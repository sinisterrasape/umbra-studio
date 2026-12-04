import { runIsland, T } from "../src/sim";
import { mulberry32 } from "../src/random";
const arg = JSON.parse(process.argv[2] ?? "{}");
Object.assign(T, arg);
for (const thr of [0.1, T.thr, 0.4]) for (const k of ["A", "B", "mix"] as const) {
  const r = runIsland(k, mulberry32(11 + (k === "A" ? 1 : k === "B" ? 2 : 5)), 60, { thr });
  console.log(thr, k, r.month, r.at.join(" "));
}
