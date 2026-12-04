import { T, computeSweep } from "../src/sim";
// Búsqueda en rejilla sobre T para acercar el modelo a las cifras objetivo de la historia.
// Uso: npx tsx scripts/tune.ts '{"vA":[0.6,0.8],"dollar":[1,1.5]}'
const target: Record<string, number> = { aWins: 26, bWins: 64, ties: 10, aheadY2: 60, nineFirstB: 75, mixFirst: 80 };
const w: Record<string, number> = { aWins: 2, bWins: 2, ties: 1, aheadY2: 1, nineFirstB: 1, mixFirst: 1 };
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
