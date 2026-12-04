// Lists every beat of the main video and the Short with its start time (mm:ss) and first words.
// Use it to choose chapter beats (localization/chapters.json) at least 10 s apart.
// Run: npx tsx scripts/beats.ts
import { MAIN_TIMELINE, SHORT_TIMELINE } from "../src/story/timeline";

const mmss = (f: number) => {
  const s = Math.floor(f / 30);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
for (const [name, tl] of [["VÍDEO", MAIN_TIMELINE], ["SHORT", SHORT_TIMELINE]] as const) {
  console.log(`\n== ${name} (${mmss(tl.total)}) ==`);
  for (const b of tl.beats) console.log(`${String(b.index).padStart(3)}  ${mmss(b.start)}  ${b.scene.kind.padEnd(5)}  ${b.text.replace(/\*/g, "").slice(0, 70)}`);
}
