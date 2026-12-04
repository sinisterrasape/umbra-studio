import { T, computeSweep } from "../src/sim";
// Búsqueda en rejilla sobre T para acercar el modelo a las cifras objetivo de la historia.
// Uso: npx tsx scripts/tune.ts '{"learn":[0.008,0.012],"wWall":[0.8,1]}'
const target: Record<string, number> = { aWins: 52, bWins: 38, ties: 10, aheadY1: 85, mixFirst: 80, meanA: 42 };
const w: Record<string, number> = { aWins: 2, bWins: 2, ties: 1, aheadY1: 1, mixFirst: 1, meanA: 1 };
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
