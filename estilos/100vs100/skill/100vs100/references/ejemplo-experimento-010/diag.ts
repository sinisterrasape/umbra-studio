import { runIsland } from "../src/sim";
import { mulberry32 } from "../src/random";
// Diagnóstico: mes medio en que cada isla marca cada casilla (temporal en el mes 16)
for (const k of ["A", "B", "mix"] as const) {
  const sum = Array(10).fill(0); let y1 = 0; let mo = 0;
  for (let i = 0; i < 100; i++) {
    const r = runIsland(k, mulberry32(i * 3 + 1), { storm: 16 });
    r.at.forEach((v, j) => (sum[j] += v)); y1 += r.y1; mo += r.month;
  }
  console.log(k, sum.map((v) => Math.round(v / 100)).join(" "), "y1", (y1 / 100).toFixed(1), "fin", (mo / 100).toFixed(1));
}
