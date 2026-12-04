import { T, computeSweep } from "../src/sim";
// Búsqueda en rejilla sobre T para acercar el modelo a las cifras objetivo de la historia.
// Uso: npx tsx scripts/tune.ts '{"learn":[0.04,0.06],"rep":[15,25]}'
const target: Record<string, number> = { aWins: 55, bWins: 38, ties: 7, aheadD20: 95, bWinsEarly: 80, mixFirst: 70, meanA: 82, meanB: 82, aWinsIntact: 100 };
const w: Record<string, number> = { aWins: 2, bWins: 2, ties: 1, aheadD20: 1, bWinsEarly: 1, mixFirst: 1, meanA: 1, meanB: 1, aWinsIntact: 1 };
const score = (st: Record<string, number>) => Object.keys(w).reduce((s, k) => s + w[k] * Math.abs((k === "bWinsEarly" ? 100 * st.bWinsEarly / Math.max(1, st.early) : k === "aWinsIntact" ? 100 * st.aWinsIntact / Math.max(1, st.intact) : st[k]) - target[k]), 0);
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
