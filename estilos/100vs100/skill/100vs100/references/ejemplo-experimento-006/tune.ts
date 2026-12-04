import { T, computeSweep } from "../src/sim";
// targets (close to the reference): demo first ~95, king ~1-3, none ~3-5, king home ~50-60, alive 91 vs 75…
const target: Record<string, number> = { aWins: 94, bWins: 2, ties: 4, kingLeads13: 62, neverOverthrown: 86, kingFamines: 27, famineDemo: 10, demoYears: 4, kingYears: 7.3, kingHomeIn10: 53, aliveDemo: 91, aliveKing: 75, palaceOverShip: 77, worstKing: 22, worstDemo: 85, smartLeadYear1: 85, smartKingFirst: 33 };
const w: Record<string, number> = { aWins: 3, bWins: 3, ties: 2, demoYears: 20, kingYears: 8, kingHomeIn10: 1, palaceOverShip: 1, smartKingFirst: 1, smartLeadYear1: 0.5, worstKing: 0.5, aliveKing: 1, aliveDemo: 1, famineDemo: 1, kingFamines: 1 };
const score = (st: Record<string, number>) => Object.keys(w).reduce((s, k) => s + w[k] * Math.abs(st[k] - target[k]), 0);
const space: Record<string, number[]> = JSON.parse(process.argv[2] ?? "{}");
const keys = Object.keys(space);
let best = { s: Infinity, cfg: {} as Record<string, number>, st: {} as Record<string, number> };
const rec = (i: number, cfg: Record<string, number>) => {
  if (i === keys.length) {
    Object.assign(T, cfg);
    const st = computeSweep().stats as unknown as Record<string, number>;
    const s = score(st);
    if (s < best.s) best = { s, cfg: { ...cfg }, st };
    return;
  }
  for (const v of space[keys[i]]) rec(i + 1, { ...cfg, [keys[i]]: v });
};
rec(0, {});
console.log(JSON.stringify(best.cfg), best.s.toFixed(1));
console.log(best.st);
