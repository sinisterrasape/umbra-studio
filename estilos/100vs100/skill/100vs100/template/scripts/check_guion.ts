import { GUION } from "../src/story/guion";
import { SHORT } from "../src/story/short";
let prev = -1; let words = 0;
const combos: Record<string, number> = {};
GUION.forEach((b, i) => {
  if (b.week < prev && i > 8) console.log(`retrocede beat ${i + 1}: ${prev} -> ${b.week}  «${b.text.slice(0, 40)}»`);
  prev = b.week;
  words += b.text.replace(/\*/g, "").split(/\s+/).length;
  if (b.scene.kind === "set") { const k = `${b.scene.set}+${b.scene.island}`; combos[k] = (combos[k] ?? 0) + 1; }
});
console.log("beats", GUION.length, "palabras", words, "≈ min", (words / 3.2 / 60).toFixed(1));
console.log(Object.entries(combos).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join("  "));
console.log("sets distintos", new Set(Object.keys(combos).map((k) => k.split("+")[0])).size);
console.log("short beats", SHORT.length);
