import { T, computeSweep } from "../src/sim";
// Búsqueda en rejilla sobre T para acercar el modelo a las cifras objetivo (las de la referencia).
const target: Record<string, number> = { aWins: 25, bWins: 47, ties: 28, aheadY3: 100, easyA: 61, easyB: 13, hardA: 9, hardB: 83, mixFirst: 90, meanB: 76 };
const w: Record<string, number> = { aWins: 2, bWins: 2, ties: 1, aheadY3: 1, easyA: 1, easyB: 1, hardA: 1, hardB: 1, mixFirst: 1, meanB: 2 };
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
