import { MAIN_TIMELINE } from "../src/story/timeline";
const want = process.argv.slice(2).map(Number);
console.log(want.map((i) => Math.round((MAIN_TIMELINE.beats[i - 1].start + MAIN_TIMELINE.beats[i - 1].end) / 2 + 10)).join(" "));
