import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 009 · 100 millonarios (isla A) vs 100 pobres (isla B) fundan una ciudad en 30 años.
// Unidad de tiempo: el MES (config: WEEKS_PER_YEAR = 12). Dos barcos naufragan el mismo día frente a dos islas
// gemelas. Cada millonario llega con 1 millón de dólares en un maletín (100 millones); los pobres, con lo puesto.
// Meta: las 10 CASILLAS de «ciudad». La última, COMERCIO (venderle algo a un barco de fuera), solo se puede
// marcar cuando pase un barco… y en este mundo el barco llega en el año 20.
// Mundo #9009, el que sigue la historia: los meses de cada casilla están escritos a mano para que cada número
// que dice el narrador coincida con la barra, el panel de casillas y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 9009;
export const STORM_WEEK = 60; // huracán (año 5) en las dos islas
export const SAIL_WEEK = { A: 99999, B: 99999 } as const; // sin barco de salida
export const SHIP_WEEK = 240; // año 20: llega el barco mercante

export type IslandId = "A" | "B";

// Las 10 casillas, en el orden del panel
export const CHECKS = ["AGUA", "COMIDA", "CASAS", "TALLER", "MUELLE", "MERCADO", "CLÍNICA", "ESCUELA", "LUZ 75%", "COMERCIO"] as const;
// [mes en que se marca, mes en que se pierde?] por casilla; varias entradas = se pierde y se recupera
type Span = [number, number?];
const CHECK_SPANS: Record<IslandId, Span[][]> = {
  // Millonarios: agua 3 (la potabilizadora del yate), clínica 6 (el doctor Iván), comida 11 (los vales de don Rodrigo),
  // mercado 14 (de vales), escuela 18, casas 20 → 6 a 5 al final del año 2. Huracán (mes 60): pierden las casas (las
  // recuperan en el 70). La SebaCoin (mes 74) hunde los vales: pierden el mercado hasta el 92. Taller 26, muelle 96,
  // luz 198 (Valeria, año 16 y medio) → 9 de 9. Comercio en el mes 243: tres meses después que los pobres.
  A: [
    [[3]], [[11]], [[20, 60], [70]], [[26]], [[96]], [[14, 74], [92]], [[6]], [[18]], [[198]], [[243]],
  ],
  // Pobres: agua 1 (el pozo de Wilmer), comida 2, taller 5 (Yeimy), casas 7 → 4 en el mes 7. Muelle 14, mercado 30
  // (doña Chela y las conchas). Huracán: pierden las casas del 60 al 64. Fiebre del año 6 → clínica en el 86,
  // luz en el 108 (la dinamo de Yeimy), escuela en el 150 (año 12 y medio) → 9 de 9. Comercio en el mes 240,5.
  B: [
    [[1]], [[2]], [[7, 60], [64]], [[5]], [[14]], [[30]], [[86]], [[150]], [[108]], [[240.5]],
  ],
};

export const checksAt = (id: IslandId, week: number): boolean[] =>
  CHECK_SPANS[id].map((spans) => spans.some(([on, off]) => week >= on && (off === undefined || week < off)));
export const checkCount = (id: IslandId, week: number) => checksAt(id, week).filter(Boolean).length;

export const MAX_WEEK = 360;

// La barra y el gráfico: casillas marcadas (escalón)
export const progressAt = (id: IslandId, week: number) => checkCount(id, week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD: habitantes y «dinero que vale algo» (millones de dólares que pueden comprar algo).
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [
  { key: "pop", icon: "people", islands: ["A", "B"] },
  { key: "money", icon: "money", islands: ["A", "B"], suffix: " M$" },
];

const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  // habitantes: nacen niños en las dos; el huracán mata a 2 millonarios (mes 60); la fiebre, a 2 pobres (mes 80).
  pop: {
    A: [[0, 100], [24, 102], [59.5, 107], [60.5, 105], [120, 119], [180, 132], [240, 146], [300, 158], [360, 167]],
    B: [[0, 100], [24, 103], [79.5, 111], [80.5, 109], [120, 121], [180, 135], [240, 149], [300, 162], [360, 172]],
  },
  // millones de dólares que pueden comprar algo: cero en la isla hasta que llega el barco (año 20). Los millonarios
  // tienen 95 (queman 4 el primer mes y a Toño se le cae 1 al mar). Pagan 12 por el pescado de los pobres y
  // gastan en generadores y medicinas. Año 30: 58 contra 33.
  money: {
    A: [[0, 0], [239.9, 0], [240, 95], [242.5, 95], [243, 83], [300, 66], [360, 58]],
    B: [[0, 0], [240.4, 0], [240.5, 2], [242.5, 2], [243, 14], [300, 26], [360, 33]],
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
  // v2.7 (Exp 009): bank building
  bank?: boolean;
};
export const townAt = (id: IslandId, week: number): TownState => {
  const c = checksAt(id, week);
  const pop = statAt("pop", id, week);
  const A = id === "A";
  const storm = week >= STORM_WEEK && week < STORM_WEEK + 3.5;
  const housed = c[2];
  // antes de tener casa para todos: tiendas (los millonarios, con las lonas del yate, 20 meses)
  const builtShare = housed ? 1 : A ? Math.min(0.5, week / 40) : Math.min(1, week / 7);
  const homes = Math.round((pop / 6) * builtShare);
  const ruined = storm ? Math.round(pop / 12) : 0;
  return {
    houses: Math.max(0, homes - ruined),
    tents: Math.max(0, Math.round(pop / 6) - homes),
    stone: A ? (week >= 70 ? 1 : 0) : week >= 64 ? 0.5 : 0, // tras el huracán: piedra (A paga, B la mitad)
    ruined,
    dock: c[4],
    clinic: c[6],
    lights: c[8] || statAt("pop", id, week) < 0, // luz desde la casilla
    turbine: A ? week >= 190 : week >= 100,
    turbines: A ? (week >= 241 ? 4 : week >= 190 ? 2 : 0) : week >= 108 ? 2 : week >= 100 ? 1 : 0,
    antenna: false,
    filter: A && week >= 2,
    dirty: storm,
    sick: storm ? 0.5 : !A && week >= 76 && week < 84 ? 0.4 : 0,
    granary: c[1],
    market: c[5],
    school: c[7],
    road: A ? week >= 120 : week >= 160,
    paddies: c[1] ? (A ? Math.min(5, 1 + Math.floor((week - 11) / 40)) : Math.min(6, 2 + Math.floor(week / 30))) : 0,
    flooded: storm,
    bank: A && week >= 16,
  };
};

// ---------------------------------------------------------------------------
// 100 MUNDOS: modelo por meses con las mismas reglas que la historia. Parámetros publicados en la descripción
// (tienen que ser estos; se ajustaron con scripts/tune.ts):
//  · 5 habilidades (0-1). Millonarios: manos 0,18 · técnica 0,16 · organizar 0,62 · cuidar 0,58 · leer 0,70.
//    Pobres: 0,62 · 0,46 · 0,30 · 0,26 · 0,25. Talento de cada mundo: ±0,08 sobre la media.
//  · Se aprende haciendo: cada mes, 0,5 % de lo que falta en la habilidad que se usa.
//  · Clínica, escuela y luz solo avanzan si la isla pasa el umbral 0,22 (a pleno ritmo en 0,62).
//  · Mercado: los millonarios pagan con vales (+150 % de trabajo manual desde que lo tienen); los pobres, con
//    conchas (+30 %). Con 60 % de probabilidad alguien imprime demasiados vales entre el año 4 y el 8: pierden
//    el mercado y el extra durante 12 a 24 meses.
//  · Huracán entre el año 4 y el 6: las dos islas pierden las casas.
//  · El barco llega entre el año 3 y el 28. Desde entonces los dólares compran: millonarios +300 % en lo que les
//    falte; pobres +40 % cuando empiezan a vender. COMERCIO = venderle algo al barco: 1 mes si la isla tiene comida,
//    muelle y manos de 0,45 o más (le sobra); si no, comprarle el pescado al vecino y revenderlo: 3 a 6 meses.
//  · Suerte de cada mes: ±5 %. Empate: 1 mes de diferencia o menos.
//  · Isla mixta 50/50: en cada habilidad, el 85 % de la mejor mitad.
// ---------------------------------------------------------------------------
export const T = { talent: 0.08, learn: 0.005, thr: 0.22, vA: 1.5, vB: 0.3, infl: 0.6, dollar: 3, dollarB: 0.4, noise: 0.05, wManual: 2.6, wSkill: 2.4, wLight: 34, surplus: 0.45, shipMin: 36 };

type Kind = "A" | "B" | "mix";
// habilidades: 0 manos · 1 técnica · 2 organizar · 3 cuidar · 4 leer
const SK: Record<"A" | "B", number[]> = {
  A: [0.18, 0.16, 0.62, 0.58, 0.7],
  B: [0.62, 0.46, 0.3, 0.26, 0.25],
};
// casilla → [habilidad, trabajo relativo, ¿necesita umbral?]
const JOBS: [number, number, boolean][] = [
  [1, 0.3, false], // 0 agua
  [0, 0.8, false], // 1 comida
  [0, 1.6, false], // 2 casas
  [1, 1.2, false], // 3 taller
  [0, 2.4, false], // 4 muelle
  [2, 0.9, false], // 5 mercado
  [3, 1.3, true], // 6 clínica
  [4, 4, true], // 7 escuela
  [1, 1, true], // 8 luz (usa T.wLight)
];
const ORDER: Record<Kind, number[]> = {
  A: [0, 6, 5, 7, 1, 2, 3, 4, 8],
  B: [0, 1, 3, 2, 4, 5, 6, 8, 7],
  mix: [0, 1, 6, 5, 3, 2, 7, 4, 8],
};

export type WorldResult = { seed: number; a: number; b: number; mix: number; nineMix: number; winner: "A" | "B" | "tie"; aheadY2: boolean; nineA: number; nineB: number };

export type Ev = { storm: number; ship: number; infl: number; inflLen: number };
export const runIsland = (k: Kind, r: () => number, ev: Ev) => {
  const base = k === "mix" ? SK.A.map((v, i) => Math.max(v, SK.B[i]) * 0.85 + Math.min(v, SK.B[i]) * 0.15) : SK[k];
  const sk = base.map((v) => Math.max(0.05, v + (r() - 0.5) * 2 * T.talent));
  const prog = JOBS.map(() => 0);
  const done = JOBS.map(() => false);
  const at = JOBS.map(() => 0);
  let y2 = 0;
  let nine = 999;
  let tradeAt = 999;
  const vBoost = k === "A" ? T.vA : k === "B" ? T.vB : (T.vA + T.vB) / 2;
  const inflates = k !== "B" && ev.infl > 0;
  for (let m = 1; m <= 420; m++) {
    const inInfl = inflates && m >= ev.infl && m < ev.infl + ev.inflLen;
    if (inflates && m === ev.infl && done[5]) {
      done[5] = false;
      prog[5] = 0;
    }
    if (m === ev.storm) {
      done[2] = false;
      prog[2] = T.wManual * 1.6 * 0.5;
    }
    const shipHere = m >= ev.ship;
    const dollars = shipHere ? (k === "B" ? (m >= tradeAt ? T.dollarB : 0) : T.dollar * (k === "mix" ? 0.6 : 1)) : 0;
    const market = done[5] && !inInfl ? vBoost : 0;
    const luck = 1 + (r() - 0.5) * 2 * T.noise;
    const rateOf = (i: number) => {
      const [s, , thr] = JOBS[i];
      sk[s] += T.learn * (1 - sk[s]);
      const eff = thr ? Math.max(0, Math.min(1, (sk[s] - T.thr) / (0.62 - T.thr))) : sk[s];
      const manual = s === 0 ? 1 + market : 1;
      return (thr ? eff * (0.6 + sk[s]) : eff * manual) * (1 + dollars) * luck;
    };
    const open = ORDER[k].filter((i) => !done[i] && !(i === 5 && inInfl));
    const shares: [number, number][] = open.length === 1 ? [[open[0], 1]] : open.length ? [[open[0], 0.6], [open[1], 0.4]] : [];
    for (const [i, sh] of shares) {
      const need = i === 8 ? T.wLight : JOBS[i][1] * (JOBS[i][2] ? T.wSkill : T.wManual);
      prog[i] += sh * rateOf(i);
      if (prog[i] >= need) {
        done[i] = true;
        at[i] = m;
      }
    }
    // COMERCIO: venderle algo al barco
    if (shipHere && tradeAt === 999) {
      const surplus = done[1] && done[4] && sk[0] > T.surplus;
      tradeAt = m + (surplus ? 1 : 3 + Math.floor(r() * 4));
    }
    const nineNow = done.every(Boolean);
    if (nineNow && nine === 999) nine = m;
    if (m === 24) y2 = done.filter(Boolean).length;
    if (nineNow && m >= tradeAt) return { month: m, y2, nine, at };
  }
  return { month: 420, y2, nine, at };
};

const simulateWorld = (seed: number): WorldResult => {
  const e = mulberry32(seed * 7 + 3);
  const ev: Ev = { storm: 48 + Math.floor(e() * 25), ship: T.shipMin + Math.floor(e() * (336 - T.shipMin + 1)), infl: 0, inflLen: 12 + Math.floor(e() * 13) };
  ev.infl = e() < T.infl ? 48 + Math.floor(e() * 49) : 0;
  const a = runIsland("A", mulberry32(seed * 3 + 1), ev);
  const b = runIsland("B", mulberry32(seed * 3 + 2), ev);
  const x = runIsland("mix", mulberry32(seed * 3 + 5), ev);
  const winner: WorldResult["winner"] = Math.abs(a.month - b.month) <= 1 ? "tie" : a.month < b.month ? "A" : "B";
  return { seed, a: a.month, b: b.month, mix: x.month, nineMix: x.nine, winner, aheadY2: a.y2 > b.y2, nineA: a.nine, nineB: b.nine };
};

export const runSweep = () => Array.from({ length: 100 }, (_, i) => simulateWorld(9000 + i));

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;

export const computeSweep = () => {
  const sweep = runSweep();
  return {
    sweep,
    stats: {
      aWins: count(sweep, "A"), // millonarios
      bWins: count(sweep, "B"), // pobres
      ties: count(sweep, "tie"),
      aheadY2: sweep.filter((r) => r.aheadY2).length, // millonarios por delante al final del año 2
      nineFirstB: sweep.filter((r) => r.nineB < r.nineA).length, // pobres marcan las 9 primero
      mixFirst: sweep.filter((r) => r.nineMix < r.nineA - 1 && r.nineMix < r.nineB - 1).length, // la mixta marca las 9 antes
      meanA: Math.round(sweep.reduce((s, r) => s + r.a, 0) / 100),
      meanB: Math.round(sweep.reduce((s, r) => s + r.b, 0) / 100),
      meanMix: Math.round(sweep.reduce((s, r) => s + r.mix, 0) / 100),
      // si el barco llega pronto (antes del año 15), ¿quién gana?
      earlyA: sweep.filter((r, i) => r.winner === "A" && shipOf(9000 + i) < 180).length,
      earlyN: sweep.filter((_, i) => shipOf(9000 + i) < 180).length,
      lateB: sweep.filter((r, i) => r.winner === "B" && shipOf(9000 + i) >= 180).length,
      lateN: sweep.filter((_, i) => shipOf(9000 + i) >= 180).length,
      meanNineA: Math.round(sweep.reduce((s, r) => s + r.nineA, 0) / 100),
      meanNineB: Math.round(sweep.reduce((s, r) => s + r.nineB, 0) / 100),
    },
  };
};
const shipOf = (seed: number) => {
  const e = mulberry32(seed * 7 + 3);
  e();
  return T.shipMin + Math.floor(e() * (336 - T.shipMin + 1));
};

const C = computeSweep();
export const SWEEP: WorldResult[] = C.sweep;
export const SWEEP_STATS = C.stats;
