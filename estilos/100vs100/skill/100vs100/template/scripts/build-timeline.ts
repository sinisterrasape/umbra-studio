// Writes public/audio/timeline.json (beat times, moods, sound cues) for scripts/gen_audio.py.
// Run after gen_voice.py:  npx tsx scripts/build-timeline.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { cuesOf, FPS, MAIN_TIMELINE, SHORT_TIMELINE, type Timeline } from "../src/story/timeline";

// timeline.json (main video) and timeline_short.json (vertical Short)
for (const [name, TIMELINE] of [["timeline.json", MAIN_TIMELINE], ["timeline_short.json", SHORT_TIMELINE]] as [string, Timeline][]) {
const CUES = cuesOf(TIMELINE);
const data = {
  fps: FPS,
  total: TIMELINE.total,
  beats: TIMELINE.beats.map((b) => ({
    start: b.start,
    end: b.end,
    voiceStart: b.voiceStart,
    voiceFrames: b.voiceFrames,
    mood: b.mood,
    kind: b.scene.kind,
    storm: b.scene.kind === "map" && b.scene.weather === "storm",
    fire: b.scene.kind === "set" && b.scene.set === "fire",
    // foley beds
    sea: b.scene.kind === "map" || (b.scene.kind === "set" && (b.scene.set === "beach" || b.scene.set === "cliff")),
    work: b.scene.kind === "set" && b.scene.set === "ship" && b.scene.cast.some((c) => c.pose === "work"),
    crowd: b.scene.kind === "set" && b.scene.set === "meeting",
    night: (b.scene.kind === "set" && b.scene.time === "night") || (b.scene.kind === "map" && b.scene.weather === "night"),
    birds: (b.scene.kind === "map" && (b.scene.weather ?? "sun") === "sun") || (b.scene.kind === "set" && (b.scene.time ?? "day") === "day" && b.scene.set !== "board" && b.scene.set !== "checklist"),
    steps: b.scene.kind === "set" && (b.scene.time ?? "day") === "day",
  })),
  cues: CUES,
};
writeFileSync(join(__dirname, "..", "public", "audio", name), JSON.stringify(data), "utf-8");
console.log(`${name}: total ${(TIMELINE.total / FPS / 60).toFixed(2)} min, ${TIMELINE.beats.length} beats, ${TIMELINE.segments.length} segments, ${CUES.length} cues`);
}
