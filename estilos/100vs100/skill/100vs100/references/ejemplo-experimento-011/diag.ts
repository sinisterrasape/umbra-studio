import { runIsland } from "../src/sim";
import { mulberry32 } from "../src/random";
// Diagnóstico: día medio en que cada isla marca cada casilla (temporal el día 30 que rompe los paneles)
for (const k of ["A", "B", "mix"] as const) {
  const sum = Array(10).fill(0); let d20 = 0; let fin = 0;
  for (let i = 0; i < 100; i++) {
    const r = runIsland(k, mulberry32(i * 3 + 1), { storm: 30, broke: true, luck: 0.5 });
    r.at.forEach((v, j) => (sum[j] += v)); d20 += r.d20; fin += r.day;
  }
  console.log(k, sum.map((v) => Math.round(v / 100)).join(" "), "d20", (d20 / 100).toFixed(1), "fin", (fin / 100).toFixed(1));
}
