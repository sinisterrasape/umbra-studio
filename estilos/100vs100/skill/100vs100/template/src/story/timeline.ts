import voz from "../../public/audio/voz.json";
import vozShort from "../../public/audio/voz_short.json";
import { GUION } from "./guion";
import { SHORT } from "./short";
import { isWhip } from "../three/views";
import type { Beat, Mood, Scene } from "./types";

export const FPS = 30;
export const IRIS = 16; // frames of an iris transition
const VOICE_LEAD = 3; // frames between the beat start and the voice
const TAIL = 4; // frames of air after each line (voice files are already trimmed)

export type TimedBeat = Beat & {
  index: number;
  start: number;
  end: number;
  voiceStart: number;
  voiceFrames: number;
  voiceFile: string;
  mood: Mood;
  segment: number;
};

export type Segment = {
  index: number;
  kind: "world" | "set";
  key: string;
  start: number;
  end: number;
  beats: number[];
};

const segmentKey = (s: Scene) => {
  if (s.kind === "set") return `set:${s.set}:${s.island}:${s.time ?? "day"}`;
  return "world";
};

type Voice = { file: string; duration: number }[];
export type Timeline = { beats: TimedBeat[]; segments: Segment[]; total: number; voiceDir: string; bed: string };

export const buildTimeline = (guion: Beat[], voz: Voice, voiceDir: string, bed: string): Timeline => {
  const beats: TimedBeat[] = [];
  let t = 0;
  guion.forEach((b, i) => {
    const v = voz[i];
    const voiceFrames = Math.ceil((v?.duration ?? 0) * FPS);
    const dur = Math.max(voiceFrames + VOICE_LEAD + TAIL, Math.round((b.hold ?? 0) * FPS), Math.round(1.5 * FPS));
    beats.push({
      ...b,
      index: i,
      start: t,
      end: t + dur,
      voiceStart: t + VOICE_LEAD,
      voiceFrames,
      voiceFile: v?.file ?? "",
      mood: b.mood ?? "normal",
      segment: -1,
    });
    t += dur;
  });

  const segments: Segment[] = [];
  for (const b of beats) {
    const key = segmentKey(b.scene);
    const last = segments[segments.length - 1];
    if (last && last.key === key) {
      last.end = b.end;
      last.beats.push(b.index);
    } else {
      segments.push({ index: segments.length, kind: key === "world" ? "world" : "set", key, start: b.start, end: b.end, beats: [b.index] });
    }
    b.segment = segments.length - 1;
  }
  return { beats, segments, total: t, voiceDir, bed };
};

export const MAIN_TIMELINE = buildTimeline(GUION, voz, "audio/voz", "audio/bed.wav");
export const SHORT_TIMELINE = buildTimeline(SHORT, vozShort, "audio/voz_short", "audio/bed_short.wav");

// The timeline being rendered. Each composition selects its own at the top of its render
// (one composition per render process), so the helpers below can stay plain functions.
export let TIMELINE: Timeline = MAIN_TIMELINE;
export const selectTimeline = (tl: Timeline) => {
  TIMELINE = tl;
};

export const beatAt = (frame: number) => {
  const { beats } = TIMELINE;
  let lo = 0;
  let hi = beats.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (beats[mid].start <= frame) lo = mid;
    else hi = mid - 1;
  }
  return beats[lo];
};

// Lightning flashes during storm beats (deterministic)
const flashCache = new Map<Timeline, number[]>();
export const flashesOf = (tl: Timeline): number[] => {
  if (!flashCache.has(tl))
    flashCache.set(
      tl,
      tl.beats
        .filter((b) => b.scene.kind === "map" && b.scene.weather === "storm")
        .flatMap((b) => {
          const out: number[] = [];
          for (let f = b.start + 20; f < b.end - 10; f += 70 + ((b.index * 37 + f) % 50)) out.push(f);
          return out;
        }),
    );
  return flashCache.get(tl)!;
};

// Sound cues for the audio bed (read by scripts/gen_audio.py through timeline.json)
export type Cue = { frame: number; type: "pop" | "stamp" | "whoosh" | "ding" | "panel" | "thunder" | "tick" };

export const cuesOf = (tl: Timeline): Cue[] => {
  const cues: Cue[] = [];
  const { beats, segments } = tl;
  for (const b of beats) {
    if (b.label) cues.push({ frame: b.start + 8, type: "pop" });
    if (b.stamp) cues.push({ frame: b.start + 10, type: "stamp" });
    const prev = beats[b.index - 1];
    const changed = !prev || prev.scene.kind !== b.scene.kind || JSON.stringify(prev.scene) !== JSON.stringify(b.scene);
    if (changed && (b.scene.kind === "card" || b.scene.kind === "popup")) cues.push({ frame: b.start + 2, type: b.scene.kind === "popup" ? "ding" : "whoosh" });
    if (changed && (b.scene.kind === "chart" || b.scene.kind === "sweep")) cues.push({ frame: b.start + 4, type: "panel" });
    if (b.progress && !prev?.progress) cues.push({ frame: b.start + 8, type: "panel" });
  }
  for (const s of segments) if (s.index > 0 && (s.kind === "set" || segments[s.index - 1].kind === "set")) cues.push({ frame: s.start, type: "whoosh" });
  // whip pans between islands on the map
  for (const b of beats) {
    const prev = beats[b.index - 1];
    if (prev && prev.scene.kind === "map" && b.scene.kind === "map" && isWhip(prev.scene.view, b.scene.view)) cues.push({ frame: b.start, type: "whoosh" });
  }
  for (const b of beats) for (const [i, c] of (b.chips ?? []).entries()) cues.push({ frame: b.start + 6 + i * 9, type: "tick" });
  for (const b of beats) if (b.ficha) cues.push({ frame: b.start + 6, type: "pop" });
  for (const b of beats) {
    if (b.fx && beats[b.index - 1]?.fx !== b.fx) cues.push({ frame: b.start + 2, type: "panel" });
    if (b.fx === "fish3") for (const k of [0, 1, 2]) cues.push({ frame: b.start + 6 + k * 12, type: "pop" });
    if (b.fx === "fishLost") cues.push({ frame: b.start + 16, type: "whoosh" });
    if (b.fx === "dinner") cues.push({ frame: b.start + 20, type: "tick" });
    if (b.mark) cues.push({ frame: b.start + 4, type: b.mark.kind === "injury" ? "stamp" : "pop" });
  }
  for (const f of flashesOf(tl)) cues.push({ frame: f, type: "thunder" });
  return cues.sort((a, b) => a.frame - b.frame);
};
