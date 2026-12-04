import { mulberry32 } from "./random";

// ---------------------------------------------------------------------------
// Experimento 004 · 100 Gen Z (isla A) vs 100 Boomers de jóvenes (isla B).
// Mundo #2026, el que sigue la historia. Las curvas están escritas a mano para
// que cada número que dice el narrador coincida con la barra y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 2026;
export const STORM_WEEK = 4; // primera tormenta (mes 1) · 2.ª: semana 17 · la peor: semana 78
export const SAIL_WEEK = { A: 200, B: 202 } as const; // Gen Z zarpa 2 semanas antes

export type IslandId = "A" | "B";

const KEYS: Record<IslandId, [number, number][]> = {
  // Gen Z: arranque lentísimo (móvil, hambre), aprende rápido, adelanta en la semana 165
  A: [
    [0, 0], [4, 0.4], [17, 2.5], [26, 5], [52, 12], [78, 22], [104, 38], [130, 54], [156, 70], [165, 77], [200, 100],
  ],
  // Boomers: arranque fuerte, reuniones atascadas (~5 meses) y cada vez más madres a media jornada
  B: [
    [0, 0], [4, 3], [17, 10], [26, 16], [52, 34], [60, 36], [82, 40], [104, 52], [130, 63], [156, 73], [165, 77], [202, 100],
  ],
};

export const MAX_WEEK = 204;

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
// Contadores vivos del HUD: niños nacidos (vivos) y gente que sigue mirando el móvil muerto.
// ---------------------------------------------------------------------------
export const HUD_STATS = { kids: ["A", "B"] as IslandId[], phone: ["A"] as IslandId[] };

const STATS: Record<"kids" | "phone", Record<IslandId, [number, number][]>> = {
  kids: {
    // Gen Z: primer bebé (Liam) la semana 40 · 21 niños al volver
    A: [[0, 0], [39.9, 0], [40, 1], [52, 4], [104, 10], [156, 16], [200, 21]],
    // Boomers: Milagros nace la semana 1 · un bebé muere en la tormenta del año 2 · 42 al volver
    B: [[0, 0], [0.9, 0], [1, 1], [30, 6], [52, 12], [78, 18], [78.5, 17], [104, 25], [156, 35], [202, 42]],
  },
  phone: {
    A: [[0, 100], [1, 95], [4, 58], [13, 14], [26, 6], [52, 3], [90, 1], [199.9, 1], [200, 0]],
    B: [[0, 0]],
  },
};

export const statAt = (kind: "kids" | "phone", id: IslandId, week: number) => {
  const k = STATS[kind][id];
  // step-wise: only whole people
  return Math.round(interp(k, week));
};

// ---------------------------------------------------------------------------
// 100 mundos: modelo estocástico pequeño con las mismas reglas que la historia.
// Parámetros publicados en la descripción (tienen que ser estos):
//   · Boomers: saben trabajar desde el día 1 (ritmo 0,60 %/semana).
//   · Gen Z: empiezan al 0,22 %/semana y aprenden un 0,0048 %/semana más cada semana (tope 0,72).
//   · Móvil: las primeras 20 semanas la Gen Z rinde un 50 % menos (nostalgia del celular).
//   · Hambre: 30 % de los mundos, la Gen Z pierde 6–20 semanas al principio.
//   · Hijos: cada nacimiento deja a una madre a media jornada 26 semanas. Boomers: 0,21 nacimientos/semana;
//     Gen Z: 0,10.
// ---------------------------------------------------------------------------

export type WorldResult = { seed: number; a: number; b: number; winner: "A" | "B" | "tie" };
export const MODEL = {
  boomerRate: 0.6,
  genzStart: 0.22,
  genzLearn: 0.0048,
  genzMax: 0.72,
  phonePenalty: 0.5,
  phoneWeeks: 20,
  famineOdds: 0.3,
  birthsBoomer: 0.21,
  birthsGenz: 0.1,
};

type Opts = { noPhone?: boolean; fewKids?: boolean };

const simulateIsland = (rand: () => number, gen: "A" | "B", o: Opts = {}) => {
  const M = MODEL;
  let p = 0;
  const births: number[] = [];
  const birthRate = gen === "B" && !o.fewKids ? M.birthsBoomer : M.birthsGenz;
  let famine = gen === "A" && rand() < M.famineOdds ? 6 + Math.floor(rand() * 15) : 0;
  for (let w = 1; w <= 600; w++) {
    if (rand() < birthRate) births.push(w);
    const recentMoms = births.filter((b) => w - b < 26).length;
    const labour = 1 - (0.5 * recentMoms) / 50; // ~50 adult women; a new mother works half a day
    let rate = gen === "B" ? M.boomerRate : Math.min(M.genzMax, M.genzStart + M.genzLearn * w);
    if (gen === "A" && !o.noPhone && w <= M.phoneWeeks) rate *= 1 - M.phonePenalty;
    if (famine > 0 && w > 4) {
      famine--;
      rate *= 0.15;
    }
    p += rate * labour * (0.75 + rand() * 0.5);
    if (rand() < 0.004) p = Math.max(0, p - 4); // storm damage, same odds for both
    if (p >= 100) return w;
  }
  return 600;
};

const runSweep = (o: Opts = {}): WorldResult[] =>
  Array.from({ length: 100 }, (_, i) => {
    const seed = 4000 + i;
    const a = simulateIsland(mulberry32(seed * 3 + 1), "A", o);
    const b = simulateIsland(mulberry32(seed * 3 + 2), "B", o);
    const winner = a === b ? "tie" : a < b ? "A" : "B";
    return { seed, a, b, winner };
  });

export const SWEEP: WorldResult[] = runSweep();

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;
const median = (xs: number[]) => {
  const s = [...xs].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};

export const SWEEP_STATS = (() => {
  const noPhone = runSweep({ noPhone: true });
  const fewKids = runSweep({ fewKids: true });
  const boomerWins = SWEEP.filter((r) => r.winner === "B");
  return {
    aWins: count(SWEEP, "A"), // Gen Z
    bWins: count(SWEEP, "B"), // Boomers
    ties: count(SWEEP, "tie"),
    // when boomers win, by how many weeks (median)
    boomerMarginWeeks: median(boomerWins.map((r) => r.a - r.b)),
    aWinsNoPhone: count(noPhone, "A"),
    bWinsFewKids: count(fewKids, "B"),
  };
})();
