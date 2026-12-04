import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 006 · «100 náufragos: Democracia vs un Rey». Remake de FSFKHbSEDB8.
// Isla A (izquierda) = Democracia: todo se vota en asamblea · isla B (derecha) = el Rey Braulio.
// Mundo nº 27 (el que sigue la historia): curvas escritas a mano para que el narrador, la barra y el
// gráfico digan lo mismo. Meta: un barco de 5 000 trabajadores-semana (100 % = barco terminado).
// ---------------------------------------------------------------------------

export const SEED = 27;
export const WORLD_NO = 27;
export const SHIP_COST = 5000; // trabajadores-semana
export const SAIL_WEEK = { A: 218, B: 431 } as const;
export const EPIDEMIC_WEEK = 89;

export type IslandId = "A" | "B";

const KEYS: Record<IslandId, [number, number][]> = {
  // Democracia: arranque lento (asambleas, 2 semanas de retraso), adelanta en la semana 125, asamblea
  // bloqueada 7 semanas (172–179) y zarpa en la 218.
  A: [
    [0, 0], [13, 0.6], [30, 3], [52, 10], [88, 20.5], [91, 20.6], [110, 30.5], [120, 35.6], [125, 38.2],
    [150, 51], [172, 63], [179, 63.2], [207, 89], [218, 100],
  ],
  // Rey: arranque rápido, pero el palacio se come cada vez más trabajo; tormentas sobre un casco a medias.
  B: [
    [0, 0], [13, 1.5], [30, 6.5], [52, 16], [88, 24.8], [91, 25.4], [120, 35.9], [125, 37.4],
    [150, 45], [172, 52], [207, 61], [218, 64], [240, 66], [262, 61], [290, 68], [318, 63], [350, 72],
    [372, 69], [395, 80], [409, 88], [431, 100],
  ],
};

export const MAX_WEEK = 431;

// Palacio del Rey en trabajadores-semana (el número pequeño de la esquina de la isla B)
const PALACE: [number, number][] = [
  [0, 0], [1, 6], [13, 70], [52, 342], [100, 1010], [125, 1474], [172, 2390], [207, 3080], [218, 3350],
  [300, 5600], [350, 7100], [409, 8820], [431, 9380],
];
export const PALACE_FINAL = 9380;

// Contadores vivos del HUD junto a cada barra.
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean };
export const HUD_STATS: HudStat[] = [
  { key: "palace", icon: "palace", islands: ["B"], hideZero: true },
];
const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  palace: { A: [[0, 0]], B: PALACE },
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

// How built each island's palace is on the map (0..1). Only the king builds one.
export const palaceAt = (id: IslandId, week: number) => (id === "B" ? Math.min(1, interpStat(PALACE, week) / PALACE_FINAL) : 0);

// Solo con GOAL.kind = "town" (no se usa aquí).
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
};
export const townAt = (id: IslandId, week: number): TownState => ({
  houses: Math.max(4, Math.round(progressAt(id, week) / 9)), stone: 0, ruined: 0, dock: false, clinic: false,
  lights: false, turbine: false, antenna: false, filter: false, dirty: false, sick: 0,
});

export const progressAt = (id: IslandId, week: number) => interpStat(KEYS[id], week);

// ---------------------------------------------------------------------------
// 100 pares de islas. Modelo semanal por agentes agregado (los mismos parámetros que se publican):
// - Barco: 5 000 trabajadores-semana. Primer año: casas, huerto, pozo… antes de volcarse en el barco.
// - Democracia: asamblea = 5 % de las horas, decisiones con 2 semanas de retraso (cuarentena incluida),
//   ritmo de trabajo que sube y baja con el ánimo; con hambre la mayoría vota comer hoy y sembrar mañana
//   (−10 puntos de trabajo para el barco durante unas semanas).
// - Rey: el que más quiere mandar (ambición alta, capacidad al azar), trabajo forzado (+), 6 guardias con
//   ración ×1,25 que sube despacio durante 4 años, palacio del 4 % al 25 % del trabajo según su ambición,
//   y cuanto más tiempo manda, menos ganas de volver. Prepara las tormentas según SU capacidad.
// - Las dos islas de un par comparten semilla: mismas tormentas (3 al año), epidemias (1 cada 2,5 años),
//   enfermos y pesca.
// ---------------------------------------------------------------------------

export type KingKind = "ambitious" | "smart";
type RunOpts = { gov: "demo" | "king"; king?: KingKind; meetX?: number; noPalace?: boolean };
type Shocks = { storms: Set<number>; epidemics: Set<number>; badYears: Set<number>; severeYears: Set<number>; seed: number };
export type IslandRun = {
  home: number | null; // week the ship sails (null = not in 10 years)
  alive: number;
  famine: boolean; // a famine killed 20 or more
  palace: number; // worker-weeks spent on the palace
  overthrown: boolean;
  shipAt52: number; // ship % at the end of year 1
  setupAt13: number; // houses/canoe/granary built by week 13 (setup progress)
};

// tuning of the model (the published parameters are in the description)
export const T = { setup: 1500, kingSetup: 1.2, shipK: 0.85, demoPlan: 1.0, p0: 0.07, pMax: 0.26, pYears: 220, demoAdjust: 0.4, deathDiv: 9, bad: 0.8, severe: 0.65, severeOdds: 0.06, mort: 0.0004, hungerPenalty: 0.05, kingEffort: 0.9, kingReact: 0, maxDeath: 0.04, reluct: 0.1 };

const shocksFor = (seed: number): Shocks => {
  const r = mulberry32(seed * 7 + 3);
  const storms = new Set<number>();
  const epidemics = new Set<number>();
  const badYears = new Set<number>();
  const severeYears = new Set<number>();
  for (let y = 0; y < 10; y++) {
    for (let i = 0; i < 3; i++) storms.add(y * 52 + Math.floor(r() * 52));
    if (r() < 0.3) badYears.add(y);
    if (r() < T.severeOdds) severeYears.add(y);
  }
  for (let w = 1; w < 520; w++) if (r() < 1 / 130) epidemics.add(w);
  return { storms, epidemics, badYears, severeYears, seed };
};

const runIsland = (sh: Shocks, o: RunOpts): IslandRun => {
  const r = mulberry32(sh.seed * 13 + (o.gov === "king" ? 5 : 1));
  const meetX = o.meetX ?? 1;
  // the king: by design the one who most wants power, not the cleverest
  const smart = o.king === "smart";
  let ambition = smart ? 0.1 + 0.2 * r() : 0.6 + 0.4 * r();
  let ability = smart ? 85 + 13 * r() : 15 + 55 * r();
  let reign = 0;
  let overthrown = false;
  let alive = 100;
  let ship = 0; // worker-weeks
  let setup = 0; // first-year camp (houses, canoe, granary, well)
  let palace = 0;
  let famine = false;
  let hungerWeeks = 0;
  let food = 40; // stock in weeks of rations
  let mood = 0.8;
  let shipAt52 = 0;
  let setupAt13 = 0;
  const lagBuffer: number[] = [];
  let fishShare = 0.4;
  let seedsEaten = 0;
  let faminesDead = 0;
  let famineBase = 0;
  let waitUntil = -1; // a reluctant king finds reasons to stay a few more weeks
  for (let w = 1; w <= 520; w++) {
    const year = Math.floor(w / 52);
    const king = o.gov === "king";
    if (king) reign++;
    // effort (work rate 0..1)
    if (!king) mood = Math.min(0.88, Math.max(0.7, mood + (r() - 0.5) * 0.04 + (food > 20 ? 0.004 : -0.01)));
    let effort = king ? T.kingEffort + 0.02 * r() : mood;
    if (!king) effort *= 1 - 0.05 * meetX;
    if (hungerWeeks > 0) effort -= T.hungerPenalty;
    // guards: 6, ration ×1,25 rising slowly over 4 years
    const guards = king ? 6 : 0;
    const ration = king ? 1.25 + 0.25 * Math.min(1, reign / 208) * ambition : 1;
    // palace share of the work: 4 % up to 25 % with ambition and years in power
    const pShare = !king || o.noPalace ? 0 : Math.min(T.pMax, T.p0 + ambition * (T.pMax - T.p0) * Math.min(1, reign / T.pYears));
    // food: 1 ration per person per day; a bad fishing year + extra mouths can turn into a famine.
    // The island moves people to fishing when the store runs low: the assembly always does (2 weeks late),
    // the king only when he notices (his ability) and his trusted guards eat first.
    const bad = sh.severeYears.has(year) ? T.severe : sh.badYears.has(year) ? T.bad : 1;
    // illness, accidents and age: a few people a year in both islands
    if (r() < (alive * T.mort) % 1 || alive * T.mort >= 1) alive = Math.max(1, alive - Math.max(1, Math.floor(alive * T.mort)));
    const need = alive + guards * (ration - 1);
    const perFisher = 3.0 * bad * (seedsEaten > 0 ? 0.93 : 1);
    const target = Math.min(0.7, Math.max(0.36, need / Math.max(1, Math.max(1, alive - guards) * effort * perFisher) + (food < 25 ? 0.08 : 0)));
    if (!king) fishShare += (target - fishShare) * T.demoAdjust;
    else if (r() < T.kingReact + ability / 100) fishShare += (target - fishShare) * (1 - 0.5 * ambition);
    food += Math.max(0, alive - guards) * effort * fishShare * perFisher * (0.94 + 0.12 * r()) - need;
    food = Math.min(60, food);
    if (seedsEaten > 0) seedsEaten--;
    if (food < 0) {
      hungerWeeks = 6;
      const dead = Math.ceil((-food / T.deathDiv) * (king ? 1 + ambition : 1));
      const died = Math.min(Math.ceil(alive * T.maxDeath), dead);
      alive -= died;
      faminesDead += died;
      if (faminesDead - famineBase >= 20 && !famine) {
        famine = true;
        if (king && r() < 0.26) {
          overthrown = true;
          ambition = 0.3 + 0.7 * r();
          ability = 15 + 70 * r();
          reign = 0;
        }
      }
      food = 0;
    } else if (hungerWeeks > 0) hungerWeeks--;
    else famineBase = faminesDead;
    // democracy: with hunger the majority votes "eat now, plant later" (seeds eaten → poorer harvests)
    const voteHunger = !king && food < 15 ? 0.1 : 0;
    if (voteHunger && !seedsEaten) seedsEaten = 30;
    // epidemic: the king quarantines at once, the assembly 2 weeks later (more sick, a few deaths)
    if (sh.epidemics.has(w)) {
      const delay = king ? 0 : 2 * meetX;
      if (r() < 0.1 + 0.06 * delay) alive = Math.max(1, alive - Math.round(r() * (2 + delay * 2)));
    }
    // decisions take 2 weeks in the democracy: build effort enters through a lag buffer
    const labor = Math.max(0, alive - guards) * effort; // the guards do not fish or build
    const buildNow = labor * Math.max(0, 1 - fishShare - voteHunger - pShare);
    let build = buildNow;
    if (!king) {
      lagBuffer.push(buildNow);
      build = lagBuffer.length > 2 * meetX ? lagBuffer.shift()! : buildNow * 0.6;
    }
    palace += labor * pShare;
    if (setup < T.setup) setup += build * (king ? T.kingSetup : 1);
    else ship += build * T.shipK * (king ? 1 : T.demoPlan); // assemblies plan the hull better: less rework
    // storms hit the unfinished hull; preparation = the king's ability or the whole island's
    if (sh.storms.has(w) && ship > 0 && ship < SHIP_COST) {
      const prep = king ? ability / 100 : 0.78;
      ship -= ship * (0.09 + 0.05 * r()) * (1 - prep);
    }
    if (w === 13) setupAt13 = setup;
    if (w === 52) shipAt52 = ship / SHIP_COST;
    // the longer he reigns, the less a king wants to go home: a reluctant king finds reasons to wait
    if (ship >= SHIP_COST) {
      if (king && !o.noPalace && waitUntil < 0) waitUntil = w + Math.round(ambition * reign * T.reluct);
      if (w < waitUntil) continue;
      return { home: w, alive, famine, palace, overthrown, shipAt52, setupAt13 };
    }
  }
  return { home: null, alive, famine, palace, overthrown, shipAt52, setupAt13 };
};

export type WorldResult = { seed: number; a: number; b: number; winner: "A" | "B" | "tie"; demo: IslandRun; king: IslandRun };

const play = (seed: number, kingOpts: Partial<RunOpts> = {}, demoOpts: Partial<RunOpts> = {}): WorldResult => {
  const sh = shocksFor(seed);
  const demo = runIsland(sh, { gov: "demo", ...demoOpts });
  const king = runIsland(sh, { gov: "king", king: "ambitious", ...kingOpts });
  const a = demo.home ?? 9999;
  const b = king.home ?? 9999;
  // tie = neither goes home in 10 years
  const winner = a === 9999 && b === 9999 ? "tie" : a <= b ? "A" : "B";
  return { seed, a, b, winner, demo, king };
};

const SEEDS = Array.from({ length: 100 }, (_, i) => 3000 + i);
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const count = <T,>(xs: T[], f: (x: T) => boolean) => xs.filter(f).length;
const pct10 = (xs: number[]) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length * 0.1) - 1];
const yr = (w: number) => Math.round((w / 52) * 10) / 10;

export const computeSweep = () => {
  const sweep = SEEDS.map((s) => play(s));
  const smart = SEEDS.map((s) => play(s, { king: "smart" }));
  const slow = SEEDS.map((s) => play(s, {}, { meetX: 2 }));
  const kingHome = sweep.filter((r) => r.king.home !== null);
  const kingFamine = sweep.filter((r) => r.king.famine);
  const stats = {
    aWins: count(sweep, (r) => r.winner === "A"),
    bWins: count(sweep, (r) => r.winner === "B"),
    ties: count(sweep, (r) => r.winner === "tie"),
    kingLeads13: count(sweep, (r) => r.king.setupAt13 > r.demo.setupAt13 * 1.08),
    neverOverthrown: count(sweep, (r) => !r.king.overthrown),
    kingFamines: kingFamine.length,
    overthrownInFamine: count(kingFamine, (r) => r.king.overthrown),
    demoYears: yr(mean(sweep.filter((r) => r.demo.home !== null).map((r) => r.demo.home!))),
    kingYears: yr(mean(kingHome.map((r) => r.king.home!))),
    kingHomeIn10: kingHome.length,
    aliveDemo: Math.round(mean(sweep.map((r) => r.demo.alive))),
    aliveKing: Math.round(mean(sweep.map((r) => r.king.alive))),
    famineDemo: count(sweep, (r) => r.demo.famine),
    palaceOverShip: count(sweep, (r) => r.king.palace > SHIP_COST),
    worstKing: pct10(sweep.map((r) => r.king.alive)),
    worstDemo: pct10(sweep.map((r) => r.demo.alive)),
    smartLeadYear1: count(smart, (r) => r.king.shipAt52 > r.demo.shipAt52),
    smartKingFirst: count(smart, (r) => r.winner === "B"),
    smartDemoFirst: count(smart, (r) => r.winner === "A"),
    slowDemoFirst: count(slow, (r) => r.winner === "A"),
    slowKingFirst: count(slow, (r) => r.winner === "B"),
  };
  return { sweep, stats };
};
const ALL = computeSweep();
export const SWEEP: WorldResult[] = ALL.sweep;
export const SWEEP_STATS = ALL.stats;
