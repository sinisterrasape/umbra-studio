import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 007 · 100 de pueblo (isla A) vs 100 de ciudad (isla B) construyen una ciudad desde cero.
// Unidad de tiempo: el MES (config: WEEKS_PER_YEAR = 12). La meta son las 10 CASILLAS de «ciudad»:
// comida suficiente, casa para todos, granero, muelle, mercado, centro de salud, camino, escuela,
// reglas escritas y luz (≥ 75 % de la gente). Las casillas se ganan… y se pueden perder.
// Mundo #6007, el que sigue la historia: los meses de cada casilla están escritos a mano para que
// cada número que dice el narrador coincida con la barra, el panel de casillas y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 6007;
export const STORM_WEEK = 60; // tormenta de 3 meses (mes 60-62)
export const SAIL_WEEK = { A: 999, B: 999 } as const; // sin barco de salida

export type IslandId = "A" | "B";

// Las 10 casillas, en el orden del panel
export const CHECKS = ["COMIDA", "CASAS", "GRANERO", "MUELLE", "MERCADO", "C. SALUD", "CAMINO", "ESCUELA", "REGLAS", "LUZ 75%"] as const;
export type CheckIdx = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
// [mes en que se marca, mes en que se pierde?] por casilla; varias entradas = se pierde y se recupera
type Span = [number, number?];
const CHECK_SPANS: Record<IslandId, Span[][]> = {
  // Pueblo: comida 6, casas 10, granero 12, muelle 17, mercado 30, salud 46 (6 al fin del año 4),
  // escuela 52, camino 55 (8), la tormenta le quita el granero en el mes 60, lo rellena en el 65,
  // reglas escritas 67 (9) y luz en el 78: tres meses después que la ciudad. Luego la luz va y viene.
  A: [
    [[6]], [[10]], [[12, 60], [65]], [[17]], [[30]], [[46]], [[55]], [[52]], [[67]],
    [[78, 97], [100, 113], [116]],
  ],
  // Ciudad: comida 6, casas 28, granero 34, mercado 41, reglas 44, muelle 45 (6 al fin del año 4),
  // salud 50 (7), la tormenta le quita el granero en el 61, camino 64, granero otra vez 66, escuela 70
  // (9 en el mes 73) y luz en el mes 75: ¡10 de 10! Luego la ciudad crece más rápido que sus norias.
  B: [
    [[6]], [[28]], [[34, 61], [66]], [[45]], [[41]], [[50]], [[64]], [[70]], [[44]],
    [[75, 90], [94, 106], [109]],
  ],
};

export const checksAt = (id: IslandId, week: number): boolean[] =>
  CHECK_SPANS[id].map((spans) => spans.some(([on, off]) => week >= on && (off === undefined || week < off)));
export const checkCount = (id: IslandId, week: number) => checksAt(id, week).filter(Boolean).length;

export const MAX_WEEK = 120;

// La barra y el gráfico: casillas marcadas (escalón)
export const progressAt = (id: IslandId, week: number) => checkCount(id, week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD: habitantes y % de gente con luz.
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [
  { key: "pop", icon: "people", islands: ["A", "B"] },
  { key: "power", icon: "bulb", islands: ["A", "B"], hideZero: true, suffix: "%" },
];

const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  // habitantes: 100 al llegar; bebés (los mismos en las dos) y barcos de recién llegados a fin de año
  // (fin del año 2: se quedan 9 en el pueblo y 4 en la ciudad). Año 6: el pueblo pasa de 170. Año 10: 275 vs 272.
  pop: {
    A: [[0, 100], [11.4, 103], [12, 112], [23.4, 116], [24, 125], [35.4, 130], [36, 141], [47.4, 146], [48, 157], [59.4, 162], [60, 166], [71.4, 170], [72, 184], [83.4, 190], [84, 205], [95.4, 211], [96, 226], [107.4, 233], [108, 251], [119.4, 258], [120, 275]],
    B: [[0, 100], [11.4, 103], [12, 109], [23.4, 113], [24, 117], [35.4, 122], [36, 136], [47.4, 141], [48, 155], [59.4, 160], [60, 165], [71.4, 170], [72, 186], [83.4, 192], [84, 207], [95.4, 213], [96, 228], [107.4, 235], [108, 252], [119.4, 259], [120, 272]],
  },
  // % de habitantes con luz. Pueblo: noria de Beto desde el año 3, 13 % en el año 3, 41 % en el año 6,
  // 57 % en el mes 73 y 75 % en el 78. Ciudad: 71 % en el mes 73 y 75 % en el 75. Después la población
  // crece más rápido que las norias y las dos pierden la casilla a ratos.
  power: {
    A: [[0, 0], [26, 0], [27, 4], [36, 13], [48, 22], [59.5, 30], [60.5, 18], [63, 30], [66, 41], [70, 49], [73, 57], [76, 70], [78, 76], [86, 82], [96, 76], [97, 73], [100, 76], [108, 80], [113, 74], [116, 77], [120, 79]],
    B: [[0, 0], [30, 0], [31, 8], [40, 20], [50, 38], [60.5, 52], [61.5, 40], [64, 52], [70, 64], [73, 71], [75, 76], [82, 84], [89, 77], [90, 74], [94, 78], [100, 82], [106, 74.5], [109, 77], [120, 80]],
  },
  // granero (raciones guardadas): la tormenta se lleva casi 200 en cada isla
  granary: {
    A: [[0, 0], [12, 40], [36, 260], [59.5, 310], [61.5, 112], [65, 180], [80, 300], [120, 340]],
    B: [[0, 0], [34, 30], [48, 220], [60.5, 300], [62.5, 104], [66, 180], [80, 290], [120, 330]],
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
// Cómo se ve cada pueblo en el mapa, mes a mes (three/town.ts lo dibuja).
// ---------------------------------------------------------------------------
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
  // v2.5 (Exp 007)
  tents?: number; granary?: boolean; market?: boolean; school?: boolean; road?: boolean; paddies?: number; flooded?: boolean;
  turbines?: number;
};
export const townAt = (id: IslandId, week: number): TownState => {
  const c = checksAt(id, week);
  const pop = statAt("pop", id, week);
  const A = id === "A";
  const housed = c[1] || (A ? week >= 10 : week >= 28);
  // antes de tener casa para todos: tiendas (la ciudad pasa 2 años y 4 meses en tiendas)
  const builtShare = housed ? 1 : A ? Math.min(1, week / 10) : Math.min(0.55, week / 50);
  const homes = Math.round((pop / 6) * builtShare);
  const storm = week >= STORM_WEEK && week < STORM_WEEK + 3.5;
  return {
    houses: Math.max(A ? 1 : 0, homes),
    tents: Math.max(0, Math.round(pop / 6) - homes),
    stone: A ? 0 : week >= 30 ? 1 : 0, // ciudad: ladrillo con el molde de Beto
    ruined: 0,
    dock: c[3],
    clinic: c[5],
    lights: statAt("power", id, week) >= 40,
    turbine: A ? week >= 26 : week >= 30,
    turbines: A ? (week >= 70 ? 3 : week >= 26 ? 1 : 0) : week >= 73 ? 4 : week >= 30 ? 2 : 0,
    antenna: false,
    filter: false,
    dirty: storm,
    sick: storm ? 0.6 : 0,
    granary: (A ? week >= 12 : week >= 34),
    market: c[4],
    school: c[7],
    road: c[6],
    paddies: A ? (week >= 1 ? Math.min(6, 2 + Math.floor(week / 12)) : 0) : week >= 3 ? Math.min(5, week >= 30 ? 3 + Math.floor((week - 30) / 24) : 1) : 0,
    flooded: storm,
  };
};

// ---------------------------------------------------------------------------
// 100 mundos: modelo por meses con las mismas reglas que la historia. Parámetros publicados
// en la descripción (tienen que ser estos; T se ajustó con scripts/tune.ts):
//  · 7 habilidades (0-1). Pueblo: comida 0,60 · materiales 0,55 · construir 0,50 · técnica 0,22 ·
//    comercio 0,26 · organizar 0,26 · cuidar 0,30. Ciudad: 0,24 · 0,38 · 0,36 · 0,48 · 0,56 · 0,50 · 0,30.
//    Talento de cada mundo: ±0,085 sobre la media; «el que más sabe» de cada isla, +0,16.
//  · Pueblo: trabajo en equipo (+25 % de trabajo manual). Ciudad: primero las herramientas
//    (24 meses trabajando al 70 %; después +40 % de trabajo manual).
//  · Casillas técnicas (mercado, salud, reglas, escuela, luz): avanzan solo si «el que más sabe» pasa
//    el umbral 0,22; a pleno ritmo en 0,62. Se aprende sobre la marcha (0,4 % de lo que falta, cada mes).
//  · La luz es una cuadrilla aparte (30 % de la gente) desde el mes 26 (pueblo) o el 24 (ciudad).
//  · Tormenta de 3 meses entre los meses 48 y 72: el granero se vacía y hay que rellenarlo.
//  · Suerte de cada mes: ±4 %. Empate: 1 mes de diferencia o menos.
//  · Barrido del umbral: «basta con saber un poco» = 0,10 · «hay que ser experto» = 0,32.
//  · Isla mixta 50/50: media de habilidades, el mejor de cada mitad, equipo +12 %, herramientas +24 %.
// ---------------------------------------------------------------------------
export const T = { talent: 0.05, toolMonths: 24, thr: 0.22, learn: 0.004, wManual: 2.8, wTech: 2.6, wLight: 9, top: 0.16, lightShare: 0.3, lightA: 26, noise: 0.04 };

type Kind = "A" | "B" | "mix";
const SK: Record<"A" | "B", number[]> = {
  A: [0.6, 0.55, 0.5, 0.22, 0.26, 0.26, 0.3],
  B: [0.24, 0.38, 0.36, 0.48, 0.56, 0.5, 0.3],
};
// casilla → [habilidad que usa, trabajo relativo, ¿técnica?]
// habilidades: 0 comida · 1 materiales · 2 construir · 3 técnica · 4 comercio · 5 organizar · 6 cuidar
const JOBS: [number, number, boolean][] = [
  [0, 0.6, false], // 0 comida
  [2, 1.0, false], // 1 casas
  [1, 1.2, false], // 2 granero
  [2, 1.6, false], // 3 muelle
  [4, 1.4, true], // 4 mercado
  [6, 1.4, true], // 5 salud
  [1, 1.8, false], // 6 camino
  [5, 1.6, true], // 7 escuela
  [5, 1.1, true], // 8 reglas
  [3, 1, true], // 9 luz (pista aparte, usa T.wLight)
];
// prioridades de cada isla (la luz va aparte, con una cuadrilla fija desde que empiezan)
const ORDER: Record<Kind, number[]> = {
  A: [0, 1, 2, 3, 4, 5, 7, 6, 8],
  B: [0, 1, 2, 4, 8, 3, 5, 6, 7],
  mix: [0, 1, 2, 3, 4, 8, 5, 6, 7],
};

export type WorldResult = { seed: number; a: number; b: number; mix: number; winner: "A" | "B" | "tie"; aheadY3: boolean };

export const runIsland = (k: Kind, r: () => number, storm: number, o: { thr: number }) => {
  const base = k === "mix" ? SK.A.map((v, i) => (v + SK.B[i]) / 2) : SK[k];
  const tal = () => (r() - 0.5) * 2 * T.talent * 1.7;
  const avg = base.map((v) => Math.max(0.05, v + tal()));
  // «el que más sabe»: el mejor de la isla (en la mixta, el mejor de las dos mitades)
  const topBase = k === "mix" ? SK.A.map((v, i) => Math.max(v, SK.B[i])) : base;
  const best = topBase.map((v) => v + T.top + tal());
  const prog = JOBS.map(() => 0);
  const done = JOBS.map(() => false);
  const at = JOBS.map(() => 0);
  const lightStart = k === "A" ? T.lightA : T.toolMonths;
  let y3 = 0;
  for (let m = 1; m <= 160; m++) {
    const toolMult = k === "A" ? 1 : m <= T.toolMonths ? 0.7 : 1 + 0.4 * (k === "mix" ? 0.6 : 1);
    const team = k === "A" ? 1.25 : k === "mix" ? 1.12 : 1;
    const luck = 1 + (r() - 0.5) * 2 * T.noise;
    const rateOf = (i: number) => {
      const [sk, , tech] = JOBS[i];
      if (!tech) return avg[sk] * team * toolMult * luck;
      const eff = Math.max(0, Math.min(1, (best[sk] - o.thr) / (0.62 - o.thr)));
      best[sk] += T.learn * (1 - best[sk]); // aprenden sobre la marcha
      return eff * (0.6 + avg[sk]) * luck;
    };
    const open = ORDER[k].filter((i) => !done[i]);
    const lightOn = m >= lightStart && !done[9];
    let left = lightOn ? 1 - T.lightShare : 1;
    if (!open.length && lightOn) left = 0;
    const shares: [number, number][] = open.length === 1 ? [[open[0], left]] : open.length ? [[open[0], left * 0.6], [open[1], left * 0.4]] : [];
    if (lightOn) shares.push([9, 1 - left]);
    for (const [i, sh] of shares) {
      const need = i === 9 ? T.wLight : JOBS[i][1] * (JOBS[i][2] ? T.wTech : T.wManual);
      prog[i] += sh * rateOf(i);
      if (prog[i] >= need) {
        done[i] = true;
        at[i] = m;
      }
    }
    if (m === storm) {
      done[2] = false;
      prog[2] = T.wManual * 1.2 * 0.4;
    }
    if (m === 36) y3 = done.filter(Boolean).length;
    if (done.every(Boolean) && (m < storm || m > storm + 2)) return { month: m, y3, at };
  }
  return { month: 160, y3, at };
};

const simulateWorld = (seed: number, thr: number): WorldResult => {
  const ev = mulberry32(seed * 7 + 3);
  const storm = 48 + Math.floor(ev() * 25);
  const a = runIsland("A", mulberry32(seed * 3 + 1), storm, { thr });
  const b = runIsland("B", mulberry32(seed * 3 + 2), storm, { thr });
  const x = runIsland("mix", mulberry32(seed * 3 + 5), storm, { thr });
  const winner: WorldResult["winner"] = Math.abs(a.month - b.month) <= 1 ? "tie" : a.month < b.month ? "A" : "B";
  return { seed, a: a.month, b: b.month, mix: x.month, winner, aheadY3: a.y3 > b.y3 };
};

export const runSweep = (thr = T.thr) => Array.from({ length: 100 }, (_, i) => simulateWorld(6000 + i, thr));

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;

export const computeSweep = () => {
  const sweep = runSweep();
  const easy = runSweep(0.1); // basta con saber un poco
  const hard = runSweep(0.32); // hay que ser experto
  return {
    sweep,
    stats: {
      aWins: count(sweep, "A"), // pueblo
      bWins: count(sweep, "B"), // ciudad
      ties: count(sweep, "tie"),
      aheadY3: sweep.filter((r) => r.aheadY3).length,
      easyA: count(easy, "A"),
      easyB: count(easy, "B"),
      hardA: count(hard, "A"),
      hardB: count(hard, "B"),
      mixFirst: sweep.filter((r) => r.mix < r.a - 1 && r.mix < r.b - 1).length,
      meanA: Math.round(sweep.reduce((s, r) => s + r.a, 0) / 100),
      meanB: Math.round(sweep.reduce((s, r) => s + r.b, 0) / 100),
      meanMix: Math.round(sweep.reduce((s, r) => s + r.mix, 0) / 100),
    },
  };
};

const C = computeSweep();
export const SWEEP: WorldResult[] = C.sweep;
export const SWEEP_STATS = C.stats;
