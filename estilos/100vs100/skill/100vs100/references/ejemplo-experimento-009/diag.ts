import { runIsland } from "../src/sim";
import { mulberry32 } from "../src/random";
// Diagnóstico: mes medio en que cada isla marca cada casilla (barco tarde, sin inflación)
for (const k of ["A", "B", "mix"] as const) {
  const sum = Array(9).fill(0); let y2 = 0;
  for (let i = 0; i < 100; i++) {
    const r = runIsland(k, mulberry32(i * 3 + 1), { storm: 60, ship: 999, infl: 0, inflLen: 0 });
    r.at.forEach((v, j) => (sum[j] += v)); y2 += r.y2;
  }
  console.log(k, sum.map((v) => Math.round(v / 100)).join(" "), "y2", (y2 / 100).toFixed(1));
}
