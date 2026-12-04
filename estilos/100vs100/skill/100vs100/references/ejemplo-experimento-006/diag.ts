import { computeSweep, T } from "../src/sim";
const { sweep } = computeSweep();
console.log("demo home", sweep.map((r) => r.a).sort((a, b) => a - b).join(" "));
console.log("king home", sweep.map((r) => r.b).sort((a, b) => a - b).join(" "));
console.log("palace", sweep.map((r) => Math.round(r.king.palace)).sort((a, b) => a - b).join(" "));
