import { mulberry32 } from "./random";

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
