import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// World #4417 (the one the story follows).
// Its ship-progress curves are authored as keyframes so the numbers the
// narrator says always match the panels and charts.
// ---------------------------------------------------------------------------

export const SEED = 4417;
export const STORM_WEEK = 47;
export const SAIL_WEEK = { A: 420, B: 417 } as const; // ship goal only: week each island sets sail

export type IslandId = "A" | "B";

const KEYS: Record<IslandId, [number, number][]> = {
  A: [
    [0, 0], [20, 14], [46, 36], [47, 24], [52, 25], [130, 41.2], [260, 66], [300, 75],
    [356, 75.3], [380, 84], [420, 100],
  ],
  B: [
    [0, 0], [20, 10], [46, 23], [47, 23.4], [130, 40.8], [260, 50], [356, 75], [417, 100],
  ],
};

export const MAX_WEEK = 420;

// Contadores vivos del HUD junto a cada barra (niños nacidos, móviles sin batería, enfermos…).
// Cada contador: key (su curva en STATS), icon, islas donde se ve, hideZero (solo si > 0), alert (en rojo).
// Ejemplo: { key: "fever", icon: "fever", islands: ["A", "B"], hideZero: true, alert: true }
// (references/ejemplo-experimento-005/sim.ts). Las curvas son (semana, valor).
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [];
// Palacio u otra obra que crece en el mapa sobre GOAL_SPOT (0..1). Ejemplo: references/ejemplo-experimento-006/sim.ts.
// Casillas que se ganan y se pierden (panel "checks" y GOAL kind "town" con max 10). Ejemplo completo:
// references/ejemplo-experimento-007/sim.ts (CHECK_SPANS con [mesQueSeMarca, mesQueSePierde?]).
export const CHECKS: readonly string[] = [];
export const checksAt = (_id: IslandId, _week: number): boolean[] => CHECKS.map(() => false);
export const palaceAt = (_id: IslandId, _week: number) => 0;
const STATS: Record<string, Record<IslandId, [number, number][]>> = {};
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

// Solo con GOAL.kind = "town": cómo se ve cada ciudad en el mapa (three/town.ts la dibuja).
// Versión completa (muelle, clínica, farolas, tormenta…) en references/ejemplo-experimento-005/sim.ts.
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
  // opcionales (Exp 007): tiendas de campaña, granero, mercado, escuela, camino, arrozales, inundación y nº de norias
  tents?: number; granary?: boolean; market?: boolean; school?: boolean; road?: boolean; paddies?: number; flooded?: boolean;
  turbines?: number;
  // opcionales (Exp 008): parte del bosque en pie (0..1), plaga (árboles amarillos), ceniza de volcán y fuerte extranjero
  forest?: number; blight?: boolean; ash?: boolean; fort?: boolean;
  // opcional (Exp 009): edificio del banco
  bank?: boolean;
  // opcionales (Exp 010, v2.8): puente sobre el río, sus mitades caídas y muro en la costa sur
  bridge?: boolean; bridgeDown?: boolean; seawall?: boolean;
};
export const townAt = (id: IslandId, week: number): TownState => ({
  houses: Math.max(4, Math.round(progressAt(id, week) / 9)), stone: 0, ruined: 0, dock: false, clinic: false,
  lights: false, turbine: false, antenna: false, filter: false, dirty: false, sick: 0,
});

export const progressAt = (id: IslandId, week: number) => {
  const k = KEYS[id];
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

// ---------------------------------------------------------------------------
// 100-world parameter sweep: a small stochastic model with the same mechanics
// (planning speed, ranking pressure -> hidden defects, storms, tide-watching).
// ---------------------------------------------------------------------------

export type WorldResult = { seed: number; a: number; b: number; ranking: boolean; winner: "A" | "B" | "tie" };

const simulateIsland = (rand: () => number, island: "A" | "B", ranking: boolean, secondStorm: number) => {
  let p = 0;
  let defects = 0;
  let stalled = false;
  const protectedOdds = island === "A" ? 0.35 : 0.85; // B has someone watching the tide
  for (let w = 1; w <= 700; w++) {
    let rate = island === "A" ? 0.25 : 0.21 + 0.0002 * w; // A plans better; B learns by doing
    if (island === "A" && ranking && w > 50) {
      rate *= 1.12; // fear makes people work faster...
      if (rand() < 0.24) defects++; // ...and hide their mistakes
    }
    p += rate * (0.7 + rand() * 0.6);
    if (rand() < 0.006 && rand() > protectedOdds) p = Math.max(0, p - 12); // storm hits an open hull
    if (island === "A" && ranking && !stalled && p >= 75) {
      stalled = true;
      w += Math.round(defects * 1.2); // hidden defects surface: weeks of rework
      p = 75;
    }
    if (w === secondStorm && p < 100) p = Math.max(0, p - 15);
    if (p >= 100) return w;
  }
  return 700;
};

export const SWEEP: WorldResult[] = Array.from({ length: 100 }, (_, i) => {
  const seed = 1000 + i;
  const rand = mulberry32(seed);
  const ranking = rand() < 0.86;
  const secondStorm = 380 + Math.floor(rand() * 90);
  const a = simulateIsland(mulberry32(seed * 3 + 1), "A", ranking, secondStorm);
  const b = simulateIsland(mulberry32(seed * 3 + 2), "B", false, secondStorm);
  const winner = Math.abs(a - b) <= 1 ? "tie" : b < a ? "B" : "A";
  return { seed, a, b, ranking, winner };
});

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);

export const SWEEP_STATS = (() => {
  const bWins = SWEEP.filter((r) => r.winner === "B").length;
  const aWins = SWEEP.filter((r) => r.winner === "A").length;
  const ties = SWEEP.filter((r) => r.winner === "tie").length;
  const aWinsNoRank = SWEEP.filter((r) => r.winner === "A" && !r.ranking).length;
  const gap = Math.round(mean(SWEEP.map((r) => r.a - r.b)));
  return { bWins, aWins, ties, aWinsNoRank, gap };
})();
