import { T, computeSweep } from "../src/sim";
// Búsqueda en rejilla sobre T para acercar el modelo a las cifras de la referencia.
// Uso: npx tsx scripts/tune.ts '{"freeP":[0.003,0.006],"volcano":[0.002,0.003]}'
const target: Record<string, number> = { serfA: 100, yearA: 250, serfB: 99, yearB: 760, kingA: 570, kingB: 570, forestA: 33, ratio: 55, warDiff: 3600 };
const w: Record<string, number> = { serfA: 3, yearA: 0.3, serfB: 3, yearB: 0.3, kingA: 0.2, kingB: 0.2, forestA: 1, ratio: 1, warDiff: 0.01 };
const score = (st: Record<string, number>) => Object.keys(w).reduce((s, k) => s + w[k] * Math.abs(st[k] - target[k]), 0);
const space: Record<string, number[]> = JSON.parse(process.argv[2] ?? "{}");
const keys = Object.keys(space);
let best = { s: Infinity, cfg: {} as Record<string, number>, st: {} as Record<string, number> };
const rec = (i: number, cfg: Record<string, number>) => {
  if (i === keys.length) {
    Object.assign(T, cfg);
    const st = computeSweep().stats as unknown as Record<string, number>;
    st.ratio = Math.round((100 * st.hungerB) / Math.max(1, st.hungerA));
    st.warDiff = st.warB - st.warA;
    const s = score(st);
    console.log(JSON.stringify(cfg), s.toFixed(1), JSON.stringify(st));
    if (s < best.s) best = { s, cfg: { ...cfg }, st };
    return;
  }
  for (const v of space[keys[i]]) rec(i + 1, { ...cfg, [keys[i]]: v });
};
rec(0, {});
console.log("MEJOR", JSON.stringify(best.cfg), best.s.toFixed(1));
console.log(best.st);
