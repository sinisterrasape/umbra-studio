import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 008 · 100 flojos (isla A) vs 100 trabajadores (isla B), 1.000 años.
// Unidad de tiempo: el AÑO (config: WEEKS_PER_YEAR = 1). Las dos islas son gemelas: el mismo bosque de árboles
// del pan (comida gratis), las mismas plagas, sequías, volcanes y barcos. Solo cambia cuánto trabaja la gente
// (flojos 18 de cada 100) y cuánto guarda de lo que le sobra.
// La barra mide qué parte de las aldeas TRABAJA PARA OTRA (siervas). Mundo #8008, el que sigue la historia:
// sus curvas están escritas a mano para que cada número que dice el narrador coincida con el HUD y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 8008;
export const STORM_WEEK = 9999; // sin tormenta de la plantilla
export const SAIL_WEEK = { A: 99999, B: 99999 } as const; // sin barco de salida

export type IslandId = "A" | "B";

// Años clave del mundo que se narra
export const Y = {
  farm: 58, // Chencho siembra yuca con su palo (coa)
  pest: 70, // plaga: mueren 9 de cada 10 árboles del pan, en las dos islas
  servA: 72, // Bahía Chica trabaja para La Sombrita
  kingA: 500, // Fermín, jefe de Loma Llena, se declara rey
  kingB: 540, // Bruno gana la guerra de los graneros
  ships: 610, // barcos de especias; peste en 630
  plague: 630,
  ciro: 680,
  volcano: 700, // volcán en la isla trabajadora: 3 años de ceniza; primer siervo en la isla B
  free: 997, // Bahía Chica se separa de Loma Llena
} as const;

const CURVES: Record<string, Record<IslandId, [number, number][]>> = {
  // % de aldeas que trabajan para otra (la barra y el gráfico)
  serf: {
    A: [[0, 0], [71.9, 0], [72, 50], [100, 40], [150, 27], [200, 28], [300, 32], [400, 38], [500, 42], [600, 45], [700, 50], [800, 53], [900, 55], [996.5, 53], [997, 52], [1000, 51]],
    B: [[0, 0], [699.9, 0], [700, 2], [703, 6], [750, 14], [800, 20], [900, 29], [1000, 35]],
  },
  // habitantes (plaga del año 70: 28 muertos de hambre en la isla floja; peste del año 630: −1.100 y −1.400)
  pop: {
    A: [[0, 100], [69.9, 140], [70.5, 112], [100, 190], [200, 700], [300, 1900], [400, 4200], [500, 8000], [629.5, 13400], [631, 12300], [700, 16000], [800, 21000], [900, 26500], [1000, 31000]],
    B: [[0, 100], [70, 150], [100, 260], [200, 1200], [300, 3400], [400, 7200], [500, 12500], [629.5, 20200], [631, 18800], [699.5, 23000], [703, 21900], [800, 30000], [900, 37500], [1000, 44000]],
  },
  // número de aldeas
  towns: {
    A: [[0, 1], [45, 1], [45.5, 2], [75, 2], [100, 5], [150, 15], [200, 18], [300, 30], [400, 45], [500, 62], [600, 78], [700, 90], [800, 102], [900, 112], [1000, 119]],
    B: [[0, 1], [20, 1], [20.5, 2], [100, 8], [200, 24], [300, 44], [400, 64], [500, 85], [600, 104], [700, 120], [800, 132], [900, 142], [1000, 150]],
  },
  // % del bosque de árboles del pan que sigue en pie (plaga del año 70; luego se tala para sembrar)
  forest: {
    A: [[0, 100], [69.5, 100], [70.5, 10], [80, 50], [150, 82], [300, 74], [500, 60], [700, 47], [900, 38], [1000, 33]],
    B: [[0, 100], [69.5, 100], [70.5, 10], [80, 50], [150, 80], [300, 70], [500, 57], [700, 45], [900, 37], [1000, 33]],
  },
};
const interp = (k: [number, number][], week: number) => {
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

export const MAX_WEEK = 1000;
export const progressAt = (id: IslandId, week: number) => interp(CURVES.serf[id], week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD: habitantes, aldeas y % de bosque en pie.
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [
  { key: "pop", icon: "people", islands: ["A", "B"] },
  { key: "towns", icon: "house", islands: ["A", "B"] },
  { key: "forest", icon: "palm", islands: ["A", "B"], suffix: "%" },
];
export const statAt = (key: string, id: IslandId, week: number) => Math.round(interp(CURVES[key]?.[id] ?? [[0, 0]], week));

export const CHECKS: readonly string[] = [];
export const checksAt = (_id: IslandId, _week: number): boolean[] => CHECKS.map(() => false);

// El palacio de cada rey crece en el mapa (Loma Llena en la isla floja, Cerro Alto en la trabajadora)
export const palaceAt = (id: IslandId, week: number) => {
  const k = id === "A" ? Y.kingA : Y.kingB;
  return week < k - 30 ? 0 : Math.min(1, 0.15 + (0.85 * (week - (k - 30))) / 110);
};

// ---------------------------------------------------------------------------
// Cómo se ve cada isla en el mapa, año a año (three/town.ts la dibuja).
// ---------------------------------------------------------------------------
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
  tents?: number; granary?: boolean; market?: boolean; school?: boolean; road?: boolean; paddies?: number; flooded?: boolean;
  turbines?: number;
  // v2.6 (Exp 008): parte del bosque que sigue en pie (0..1), árboles amarillos por una plaga, ceniza de volcán y fuerte extranjero
  forest?: number; blight?: boolean; ash?: boolean; fort?: boolean;
};
export const townAt = (id: IslandId, week: number): TownState => {
  const A = id === "A";
  const pop = statAt("pop", id, week);
  // casas en el mapa: crecen con el logaritmo de la población (de 100 a 44.000 habitantes)
  const built = A ? (week < 8 ? 0 : 1) : 1; // los flojos no construyen nada los primeros años
  const houses = Math.round(built * Math.max(A ? 2 : 3, 4 + 17 * Math.log10(pop / 100)));
  const farm = A ? Y.farm : 75;
  const ash = !A && week >= Y.volcano && week < Y.volcano + 3.2;
  const plagueSick = week >= Y.plague && week < Y.plague + 2;
  return {
    houses,
    stone: week >= 450 ? Math.min(1, (week - 450) / 400) : 0,
    ruined: 0,
    dock: week >= (A ? Y.ships : 560),
    clinic: week >= Y.plague,
    lights: false,
    turbine: false,
    antenna: false,
    filter: false,
    dirty: ash,
    sick: plagueSick ? 0.5 : 0,
    granary: A ? week >= Y.farm : week >= 1,
    market: week >= (A ? 300 : 250),
    school: false,
    road: week >= 400,
    paddies: week < farm ? 0 : Math.min(8, 1 + Math.floor((week - farm) / 70)),
    flooded: ash,
    forest: statAt("forest", id, week) / 100,
    blight: week >= Y.pest - 0.6 && week < Y.pest + 2,
    ash,
    fort: A && week >= Y.ships + 2,
  };
};

// ---------------------------------------------------------------------------
// 100 MUNDOS. Modelo por años, aldea a aldea, con las mismas reglas en las dos islas. Parámetros publicados
// en la descripción (tienen que ser estos; se ajustaron con scripts/tune.ts):
//  · Trabajo: flojos 0,18 · trabajadores 1,0. Recogen fruta: lo que necesitan + 50 % × su trabajo.
//  · Guardan de lo que sobra: fruta, flojos 5 % · trabajadores 50 %; cosecha, flojos 40 % · trabajadores 80 %.
//    Lo guardado se pudre un 20 % al año. Los trabajadores solo tienen más hijos con 1,5 años de comida
//    en el granero; los flojos, siempre que sobre comida. Crecimiento máximo: 1,1 % al año.
//  · Bosque: da comida gratis para 900 personas; tras una plaga queda al 10 % y se recupera un 7 % al año
//    de lo que falta. Desde que se siembra, se tala poco a poco: en 900 años, el 64 %.
//  · Agricultura: cada año alguien puede inventarla (1 entre 70, desde el año 15) y su aldea empieza a sembrar.
//    Una persona que siembra produce 7 raciones × su trabajo × la tierra buena que queda (52.000 personas
//    sembrando la agotan). Las demás aldeas siembran solo si falta fruta (flojos +4 %/año, trabajadores +12 %).
//  · Plagas (1 cada 110 años: el bosque al 10 %), sequías (1 cada 18: cosecha al 45 %), volcán (1 cada 350
//    años desde el año 150: 3 años sin cosecha en un tercio de las aldeas). Peste de los barcos: un año entre
//    el 560 y el 680, −4,5 %. Los mismos sucesos, en el mismo año, en las dos islas.
//  · Hambre: una aldea sin comida ni granero busca la aldea con el granero más lleno; si le alcanza para
//    cubrir lo que falta, pasa a trabajar para ella (sierva: trabaja 0,81, siembra y entrega el 45 % de lo
//    que produce). Si nadie puede, muere de hambre un 20 % de lo que falta. Cada sierva se libera con un 1 % al año.
//  · Aldeas de 260 personas como máximo; al pasar, se parten en dos (cada una con la mitad del granero).
//  · Guerras: con 12 aldeas o más, cada año hay guerra con probabilidad 0,3 % por cada aldea con medio año
//    de comida guardada; muere un 6 % de las dos aldeas y el ganador se queda el granero y suma un aliado.
//    Rey: con 40 aldeas o más, la primera aldea con 3 aliados o siervas.
// ---------------------------------------------------------------------------
export const T = {
  workA: 0.18, workB: 1.0, keepA: 0.05, keepB: 0.5, rot: 0.2,
  forestCap: 900, regrow: 0.07, clear: 0.64,
  invent: 1 / 70, yieldF: 7, adoptA: 0.04, adoptB: 0.12, keepCropA: 0.4, keepCropB: 0.8, prudeA: 0, prudeB: 1.5, extra: 0.5, marginA: 0.1, marginB: 0.3,
  pest: 1 / 110, drought: 1 / 18, droughtKeep: 0.45, volcano: 1 / 350, volcanoFrom: 150,
  serfWork: 0.81, tribute: 0.45, freeP: 0.01, hungerDie: 0.2,
  growth: 0.011, vsize: 260, land: 52000,
  war: 0.003, warFrom: 12, warDie: 0.06, kingN: 3, kingTowns: 40,
};

type Village = { pop: number; store: number; farm: number; master: number; allies: number; east: boolean };
export type IslandRun = { serf: number; king: number; forest: number; hunger: number; war: number; pop: number; towns: number; serfShare: number };

type Events = { pest: boolean[]; drought: boolean[]; volcano: boolean[]; plagueYear: number };
const makeEvents = (seed: number): Events => {
  const r = mulberry32(seed * 7 + 3);
  const pest: boolean[] = [], drought: boolean[] = [], volcano: boolean[] = [];
  for (let y = 0; y <= 1000; y++) {
    pest.push(y > 10 && r() < T.pest);
    drought.push(y > 5 && r() < T.drought);
    volcano.push(y >= T.volcanoFrom && r() < T.volcano);
  }
  return { pest, drought, volcano, plagueYear: 560 + Math.floor(r() * 121) };
};

export const runIsland = (k: IslandId, ev: Events, r: () => number): IslandRun => {
  const work = k === "A" ? T.workA : T.workB;
  const keep = k === "A" ? T.keepA : T.keepB;
  const adopt = k === "A" ? T.adoptA : T.adoptB;
  const vs: Village[] = [{ pop: 100, store: 0, farm: 0, master: -1, allies: 0, east: false }];
  let forest = 1, knows = -1, inventor = 0, serf = -1, king = -1, hunger = 0, war = 0;
  let volcanoLeft = 0;
  for (let y = 1; y <= 1000; y++) {
    if (knows < 0 && y >= 15 && r() < T.invent) {
      knows = y;
      inventor = Math.floor(r() * vs.length);
    }
    // bosque: plaga, recuperación y tala para sembrar
    const fmax = knows < 0 ? 1 : 1 - T.clear * Math.min(1, (y - knows) / 900);
    if (ev.pest[y]) forest *= 0.1;
    else forest += T.regrow * (fmax - forest);
    forest = Math.min(forest, fmax);
    if (ev.volcano[y]) volcanoLeft = 3;
    const totalPop = vs.reduce((s, v) => s + v.pop, 0);
    const cropOf: number[] = vs.map(() => 0);
    // la tierra buena se acaba: cuantos más siembran, menos rinde cada uno
    const farmers = vs.reduce((s, v) => s + v.pop * v.farm, 0);
    const yieldNow = T.yieldF * Math.max(0.12, 1 - farmers / T.land);
    const freePer = (forest * T.forestCap) / Math.max(1, totalPop); // raciones gratis por persona
    // producción de cada aldea
    const prod = vs.map((v, i) => {
      if (knows >= 0 && i === inventor && v.farm < 0.3) v.farm = 0.3;
      const target = Math.min(1, Math.max(0, 1 - freePer) + (k === "A" ? T.marginA : T.marginB));
      if (knows >= 0 && (freePer < 1 || v.master >= 0) && v.farm < target) v.farm = Math.min(target, v.farm + adopt);
      if (v.master >= 0 && v.farm < 0.8) v.farm = Math.min(0.8, v.farm + 0.2); // las siervas siembran para su señor
      const w = v.master >= 0 ? T.serfWork : work;
      let crop = v.pop * v.farm * yieldNow * w;
      if (ev.drought[y]) crop *= T.droughtKeep;
      if (volcanoLeft > 0 && v.east) crop = 0;
      const forage = v.pop * (1 - v.farm) * Math.min(freePer, 1 + T.extra * w);
      cropOf[i] = crop;
      return forage + crop;
    });
    // tributo de las siervas a su señor
    vs.forEach((v, i) => {
      if (v.master >= 0) {
        const t = prod[i] * T.tribute;
        prod[i] -= t;
        prod[v.master] += t;
      }
    });
    if (volcanoLeft > 0) volcanoLeft--;
    // comer, guardar, pedir ayuda o pasar hambre
    vs.forEach((v, i) => {
      const s = prod[i] - v.pop;
      v.store *= 1 - T.rot;
      if (s >= 0) {
        // lo cosechado se guarda en las dos islas; la fruta del bosque, solo si la gente es previsora
        const fromCrop = Math.min(s, cropOf[i]);
        v.store += fromCrop * (k === "A" ? T.keepCropA : T.keepCropB) + (s - fromCrop) * keep;
        // crecen a tope solo si sobra al menos un 20 %; los previsores, además, solo si el granero guarda prude años de comida
        if (v.store >= v.pop * (k === "A" ? T.prudeA : T.prudeB)) v.pop *= 1 + T.growth * Math.min(1, s / v.pop / 0.2);
        return;
      }
      let d = -s;
      const use = Math.min(v.store, d);
      v.store -= use;
      d -= use;
      if (d <= 0.5) return;
      // la aldea con el granero más lleno (que no sea su sierva)
      let best = -1;
      vs.forEach((u, j) => {
        if (j !== i && u.master !== i && u.store >= d && (best < 0 || u.store > vs[best].store)) best = j;
      });
      if (best >= 0) {
        vs[best].store -= d;
        if (v.master < 0) {
          v.master = best;
          if (serf < 0) serf = y;
        }
        return;
      }
      const dead = d * T.hungerDie;
      hunger += dead;
      v.pop = Math.max(10, v.pop - dead);
    });
    // peste de los barcos
    if (y === ev.plagueYear) vs.forEach((v) => (v.pop *= 1 - 0.045));
    // las siervas se liberan de vez en cuando
    vs.forEach((v) => {
      if (v.master >= 0 && r() < T.freeP) v.master = -1;
    });
    // guerras entre aldeas
    // más graneros llenos, más que pelear: la probabilidad crece con las aldeas que guardan medio año de comida
    const rich = vs.filter((v) => v.store >= 0.5 * v.pop).length;
    if (vs.length >= T.warFrom && r() < T.war * rich) {
      const a = Math.floor(r() * vs.length);
      let b = Math.floor(r() * vs.length);
      if (b === a) b = (a + 1) % vs.length;
      const dead = (vs[a].pop + vs[b].pop) * T.warDie;
      vs[a].pop *= 1 - T.warDie;
      vs[b].pop *= 1 - T.warDie;
      war += dead;
      const [w, l] = vs[a].store + vs[a].pop >= vs[b].store + vs[b].pop ? [a, b] : [b, a];
      vs[w].store += vs[l].store;
      vs[l].store = 0;
      vs[w].allies++;
    }
    // rey: la primera aldea con 3 aliados o siervas
    if (king < 0 && vs.length >= T.kingTowns) {
      const serfs = vs.map(() => 0);
      vs.forEach((v) => v.master >= 0 && serfs[v.master]++);
      if (vs.some((v, i) => v.allies + serfs[i] >= T.kingN)) king = y;
    }
    // las aldeas grandes se parten
    const n = vs.length;
    for (let i = 0; i < n; i++) {
      const v = vs[i];
      if (v.pop > T.vsize) {
        v.pop /= 2;
        v.store /= 2;
        vs.push({ pop: v.pop, store: v.store, farm: v.farm, master: v.master >= 0 ? v.master : -1, allies: 0, east: r() < 1 / 3 });
      }
    }
  }
  const serfs = vs.filter((v) => v.master >= 0).length;
  return {
    serf, king, forest, hunger: Math.round(hunger), war: Math.round(war),
    pop: Math.round(vs.reduce((s, v) => s + v.pop, 0)), towns: vs.length, serfShare: serfs / vs.length,
  };
};

export type WorldResult = { seed: number; a: IslandRun; b: IslandRun; winner: "A" | "B" | "tie" };

const simulateWorld = (seed: number): WorldResult => {
  const ev = makeEvents(seed);
  const a = runIsland("A", ev, mulberry32(seed * 3 + 1));
  const b = runIsland("B", ev, mulberry32(seed * 3 + 2));
  const ya = a.serf < 0 ? 9999 : a.serf;
  const yb = b.serf < 0 ? 9999 : b.serf;
  // «winner» = la isla donde aparece ANTES alguien que trabaja para otro (empate: ninguna o el mismo año)
  const winner: WorldResult["winner"] = ya === yb ? "tie" : ya < yb ? "A" : "B";
  return { seed, a, b, winner };
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

export const computeSweep = () => {
  const sweep = Array.from({ length: 100 }, (_, i) => simulateWorld(8000 + i));
  const has = (k: "a" | "b") => sweep.filter((w) => w[k].serf >= 0);
  return {
    sweep,
    stats: {
      aWins: sweep.filter((w) => w.winner === "A").length, // los flojos tienen siervos antes
      bWins: sweep.filter((w) => w.winner === "B").length,
      ties: sweep.filter((w) => w.winner === "tie").length,
      serfA: has("a").length, // mundos con siervos
      serfB: has("b").length,
      yearA: Math.round(mean(has("a").map((w) => w.a.serf)) / 10) * 10, // año medio del primer siervo
      yearB: Math.round(mean(has("b").map((w) => w.b.serf)) / 10) * 10,
      kingA: Math.round(mean(sweep.filter((w) => w.a.king >= 0).map((w) => w.a.king)) / 10) * 10,
      kingB: Math.round(mean(sweep.filter((w) => w.b.king >= 0).map((w) => w.b.king)) / 10) * 10,
      forestA: Math.round(mean(sweep.map((w) => w.a.forest)) * 100),
      forestB: Math.round(mean(sweep.map((w) => w.b.forest)) * 100),
      hungerA: Math.round(mean(sweep.map((w) => w.a.hunger))),
      hungerB: Math.round(mean(sweep.map((w) => w.b.hunger))),
      warA: Math.round(mean(sweep.map((w) => w.a.war)) / 100) * 100,
      warB: Math.round(mean(sweep.map((w) => w.b.war)) / 100) * 100,
      popA: Math.round(mean(sweep.map((w) => w.a.pop))),
      popB: Math.round(mean(sweep.map((w) => w.b.pop))),
      shareA: Math.round(mean(sweep.map((w) => w.a.serfShare)) * 100),
      shareB: Math.round(mean(sweep.map((w) => w.b.serfShare)) * 100),
    },
  };
};

const C = computeSweep();
export const SWEEP: WorldResult[] = C.sweep;
export const SWEEP_STATS = C.stats;
