import { mulberry32 } from "./random";

// ---------------------------------------------------------------------------
// Experimento 005 · 100 de Ingeniería (isla A) vs 100 de Medicina (isla B) fundan una ciudad.
// La unidad de tiempo es el MES (config: WEEKS_PER_YEAR = 12); el campo `week` de los beats es el mes.
// La meta es la POBLACIÓN: empieza en 100 y crece con el barco de recién llegados de cada fin de año.
// Mundo #2027, el que sigue la historia: las curvas están escritas a mano para que cada número que
// dice el narrador coincida con la barra, el gráfico y el marcador.
// ---------------------------------------------------------------------------

export const SEED = 2027;
export const STORM_WEEK = 87; // botón 2: gran tormenta (mes 87, año 8)
export const EPIDEMIC_WEEK = 44; // botón 1: epidemia de fiebre + río sucio (mes 44, año 4)
export const SAIL_WEEK = { A: 999, B: 999 } as const; // sin barco de salida en este vídeo

export type IslandId = "A" | "B";

// Población al final de cada año (lo que dice el narrador)
export const YEAR_END: Record<IslandId, number[]> = {
  A: [100, 125, 158, 191, 190, 214, 256, 295, 328, 365, 401],
  B: [100, 118, 145, 172, 202, 232, 273, 307, 321, 358, 393],
};

// El barco llega el último mes de cada año: la población sube de golpe en ese mes.
const yearSteps = (id: IslandId): [number, number][] => {
  const k: [number, number][] = [[0, 100]];
  for (let y = 1; y <= 10; y++) {
    const m = y * 12;
    // durante el año la población apenas cambia (algún nacimiento), y en el mes del barco salta
    k.push([m - 0.6, YEAR_END[id][y - 1] + (id === "A" && y === 4 ? 0 : 0)]);
    k.push([m, YEAR_END[id][y]]);
  }
  return k;
};

const withEvents = (id: IslandId): [number, number][] => {
  const k = yearSteps(id);
  if (id === "A") {
    // epidemia: 21 evacuados entre el mes 45 y el 47 (191 → 170); el barco del año 4 trae 19 (+1 nacimiento) → 190
    const i = k.findIndex(([w]) => w === 48 - 0.6);
    k.splice(i, 1, [44, 191], [45.2, 191], [46.3, 170], [47.4, 170]);
  } else {
    // tormenta del mes 87: 20 se van (307 → 287); el barco del año 8 trae 34 → 321
    const i = k.findIndex(([w]) => w === 96 - 0.6);
    k.splice(i, 1, [87, 307], [88, 287], [95.4, 287]);
  }
  return k.sort((a, b) => a[0] - b[0]);
};

const KEYS: Record<IslandId, [number, number][]> = { A: withEvents("A"), B: withEvents("B") };

export const MAX_WEEK = 120;

const interp = (k: [number, number][], week: number) => {
  if (week <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (week <= k[i][0]) {
      const [w0, p0] = k[i - 1];
      const [w1, p1] = k[i];
      return p0 + ((p1 - p0) * (week - w0)) / (w1 - w0);
    }
  }
  return k[k.length - 1][1];
};

export const progressAt = (id: IslandId, week: number) => interp(KEYS[id], week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD, junto a la barra de cada isla (icono de hud/Icons.tsx).
// hideZero: solo se ven cuando valen más de 0.
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: "fever" | "baby" | "phone" | "bulb" | "house"; islands: IslandId[]; hideZero?: boolean; alert?: boolean };
export const HUD_STATS: HudStat[] = [{ key: "fever", icon: "fever", islands: ["A", "B"], hideZero: true, alert: true }];

const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  fever: {
    // Ingeniería: pico de 78 con fiebre; el filtro (mes 51) acaba con la epidemia
    A: [[0, 0], [44, 0], [44.5, 8], [45.2, 45], [45.8, 78], [46.5, 70], [48, 50], [50, 25], [51, 8], [51.6, 0]],
    // Medicina: 18 con fiebre leve; resuelto en el mes 48
    B: [[0, 0], [44, 0], [44.3, 2], [45.5, 10], [47, 18], [47.5, 5], [47.9, 0]],
  },
};

export const statAt = (key: string, id: IslandId, week: number) => Math.round(interp(STATS[key]?.[id] ?? [[0, 0]], week));

// ---------------------------------------------------------------------------
// Cómo se ve cada ciudad en el mapa, mes a mes (three/town.ts la dibuja).
// ---------------------------------------------------------------------------
export type TownState = {
  houses: number; // casas en pie
  stone: number; // 0..1: parte de las casas que son de piedra (el resto, madera ligera)
  ruined: number; // casas derribadas (escombros)
  dock: boolean; // muelle grande
  clinic: boolean; // clínica con sala de aislamiento (cruz roja en el tejado)
  lights: boolean; // farolas encendidas (turbina + generador)
  turbine: boolean;
  antenna: boolean; // antena de Toño
  filter: boolean; // filtro de agua de Clara
  dirty: boolean; // río verde y turbio
  sick: number; // 0..1: calles vacías (gente en cama)
};

const housesFor = (pop: number) => Math.round(pop / 9);

export const townAt = (id: IslandId, week: number): TownState => {
  const pop = progressAt(id, week);
  const A = id === "A";
  const dirty = week >= EPIDEMIC_WEEK && week < 52;
  const sick = A ? Math.min(1, statAt("fever", "A", week) / 100) : statAt("fever", "B", week) / 100;
  const stormed = !A && week >= STORM_WEEK;
  const rebuilt = !A ? Math.max(0, Math.min(1, (week - 96) / 24)) : 1;
  const ruined = stormed ? Math.round(10 * (1 - rebuilt)) : 0;
  return {
    houses: Math.max(4, housesFor(pop) - ruined),
    stone: A ? (week < 3 ? 0 : 1) : stormed ? rebuilt * 0.8 : 0,
    ruined,
    dock: A ? week >= 16 : week >= 40,
    clinic: A ? week >= 42 : week >= 16,
    lights: A ? week >= 27 : week >= 65 && !(week >= STORM_WEEK && week < 98),
    turbine: A ? week >= 27 : week >= 65,
    antenna: A && week >= 30,
    filter: A && week >= 51,
    dirty,
    sick,
  };
};

// ---------------------------------------------------------------------------
// 100 mundos: modelo estocástico pequeño con las mismas reglas que la historia.
// Parámetros publicados en la descripción (tienen que ser estos):
//   · 10 años; cada fin de año llega un barco con N = 26 + 2·año ± 6 personas, igual para las dos islas.
//   · Se quedan: 45 % + 45 % × infraestructura − pánico (± 14 % de azar); +0,6 % de crecimiento natural al año.
//   · Infraestructura (casas, luz, muelle): Ingeniería 0,45 + 0,12/año; Medicina 0,08 + 0,16/año (tope 1),
//     × talento de cada mundo (0,95–1,05).
//   · Epidemia (mes 38–60 al azar): Ingeniería evacúa 12–26 (19 de media) y ese año un 25 % menos de
//     recién llegados se queda; Medicina evacúa 0–2 (30 % de los mundos) y gana +3 puntos de atractivo.
//   · Tormenta (mes 70–110 al azar): derriba 40–60 casas de madera de Medicina (se van 0,3 personas
//     por casa y un 10 % menos se queda ese año) y daña 12–26 de piedra de Ingeniería (nadie se va).
//   · Isla mixta 50/50: infraestructura de Ingeniería, epidemia como Medicina (0–2), −6 puntos de atractivo
//     (más tiempo de acuerdos) y tormenta de 8–22 casas.
//   · Ingeniería que duerme bien: la mitad de evacuados y 20 % de pánico.
//   · Empate: diferencia de 6 habitantes o menos.
// ---------------------------------------------------------------------------

export type WorldResult = { seed: number; a: number; b: number; winner: "A" | "B" | "tie"; aheadY3: boolean; overtake: boolean; evacA: number; evacB: number; ruinA: number; ruinB: number; mixed: number };

type Opts = { noEpidemic?: boolean; noStorm?: boolean; sleepFix?: boolean };
type Kind = "A" | "B" | "mix";

const infra = (k: Kind, year: number) => {
  if (k === "B") return Math.min(1, 0.08 + 0.16 * year);
  return Math.min(1, 0.45 + 0.12 * year);
};

const simulateWorld = (seed: number, o: Opts = {}) => {
  const ev = mulberry32(seed * 7 + 3); // shared schedule: epidemic, storm, newcomers
  const epi = o.noEpidemic ? 999 : 38 + Math.floor(ev() * 23);
  const storm = o.noStorm ? 999 : 70 + Math.floor(ev() * 41);
  const ships = Array.from({ length: 10 }, (_, i) => Math.round(26 + 2 * (i + 1) + (ev() - 0.5) * 12));
  const run = (k: Kind, r: () => number) => {
    let pop = 100;
    let evac = 0;
    let ruin = 0;
    let y3 = 0;
    const byYear: number[] = [];
    const talent = 0.95 + r() * 0.1;
    for (let y = 1; y <= 10; y++) {
      let panic = 0;
      let bonus = 0;
      const epiYear = Math.ceil(epi / 12) === y;
      const stormYear = Math.ceil(storm / 12) === y;
      if (epiYear) {
        if (k === "A") {
          const e = Math.round((12 + r() * 14) * (o.sleepFix ? 0.5 : 1));
          evac += e;
          pop -= e;
          panic += o.sleepFix ? 0.2 : 0.25;
        } else {
          const e = r() < 0.3 ? 1 + Math.floor(r() * 2) : 0;
          evac += e;
          pop -= e;
          bonus += 0.03;
        }
      }
      if (stormYear) {
        if (k === "B") {
          const d = 40 + Math.floor(r() * 21);
          ruin += d;
          pop -= Math.round(d * 0.3);
          panic += 0.1;
        } else ruin += (k === "mix" ? 8 : 12) + Math.floor(r() * 15);
      }
      const inf = Math.min(1, infra(k, y) * talent) - (k === "B" && y > Math.ceil(storm / 12) ? 0 : 0);
      const stay = Math.max(0.05, Math.min(1, 0.45 + 0.45 * inf - panic + bonus + (k === "mix" ? -0.06 : 0)));
      pop += Math.round(ships[y - 1] * stay * (0.86 + r() * 0.28)) + Math.round(pop * 0.006);
      byYear.push(pop);
      if (y === 3) y3 = pop;
    }
    return { pop, evac, ruin, y3, byYear };
  };
  const a = run("A", mulberry32(seed * 3 + 1));
  const b = run("B", mulberry32(seed * 3 + 2));
  const m = run("mix", mulberry32(seed * 3 + 5));
  const epiYear = Math.ceil(epi / 12);
  const overtake = a.byYear.some((p, i) => i + 1 >= epiYear && b.byYear[i] > p);
  const winner: WorldResult["winner"] = Math.abs(a.pop - b.pop) <= 6 ? "tie" : a.pop > b.pop ? "A" : "B";
  return { seed, a: a.pop, b: b.pop, winner, aheadY3: a.y3 > b.y3, overtake, evacA: a.evac, evacB: b.evac, ruinA: a.ruin, ruinB: b.ruin, mixed: m.pop };
};

export const runSweep = (o: Opts = {}): WorldResult[] => Array.from({ length: 100 }, (_, i) => simulateWorld(5000 + i, o));

export const SWEEP: WorldResult[] = runSweep();

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

export const SWEEP_STATS = (() => {
  const noEpi = runSweep({ noEpidemic: true });
  const noStorm = runSweep({ noStorm: true });
  const sleep = runSweep({ sleepFix: true });
  return {
    aWins: count(SWEEP, "A"), // Ingeniería
    bWins: count(SWEEP, "B"), // Medicina
    ties: count(SWEEP, "tie"),
    aheadY3: SWEEP.filter((r) => r.aheadY3).length,
    overtake: SWEEP.filter((r) => r.overtake).length,
    evacA: Math.round(mean(SWEEP.map((r) => r.evacA)) * 10) / 10,
    evacB: Math.round(mean(SWEEP.map((r) => r.evacB)) * 10) / 10,
    ruinA: Math.round(mean(SWEEP.map((r) => r.ruinA))),
    ruinB: Math.round(mean(SWEEP.map((r) => r.ruinB))),
    noEpiA: count(noEpi, "A"),
    noEpiB: count(noEpi, "B"),
    noStormA: count(noStorm, "A"),
    noStormB: count(noStorm, "B"),
    sleepA: count(sleep, "A"),
    sleepB: count(sleep, "B"),
    mixedWins: SWEEP.filter((r) => r.mixed > r.a && r.mixed > r.b).length,
    mixedMedian: [...SWEEP.map((r) => r.mixed)].sort((x, y) => x - y)[50],
  };
})();
