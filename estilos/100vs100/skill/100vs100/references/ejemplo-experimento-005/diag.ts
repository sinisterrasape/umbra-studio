import { runSweep } from "../src/sim";
const sd = (x: number[]) => { const m = x.reduce((a, b) => a + b, 0) / x.length; return [Math.round(m * 10) / 10, Math.round(Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length) * 10) / 10]; };
for (const o of [{}, { noEpidemic: true }, { noStorm: true }, { noEpidemic: true, noStorm: true }, { sleepFix: true }]) {
  const r = runSweep(o);
  console.log(JSON.stringify(o), "diff", sd(r.map((x) => x.a - x.b)), "A", sd(r.map((x) => x.a)), "B", sd(r.map((x) => x.b)), "mix", sd(r.map((x) => x.mixed)));
}
