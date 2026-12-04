import { Audio } from "@remotion/media";
import { GOAL, GROUPS, LABELS } from "./story/config";
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ChoicePopup, Flash, Stamp, StormTint, TopBar } from "./hud/Hud";
import { CharacterMark, FxPanel, Vignette } from "./hud/Fx";
import { Minimap } from "./hud/Minimap";
import { BoardPanel, Banner, Card, Chart, Chips, ChunkedSubtitle, Dim, FichaCard, Motion, NameTag, SweepGrid } from "./hud/Overlays";
import { COLORS, TITLE_FONT } from "./hud/fonts";
import { SAIL_WEEK, palaceAt, progressAt, townAt } from "./sim";
import { arrivalPath } from "./three/town";
import { CAST } from "./story/cast";
import { beatAt, flashesOf, IRIS, MAIN_TIMELINE, selectTimeline, SHORT_TIMELINE, TIMELINE, type TimedBeat } from "./story/timeline";
import { TallContext, useTall } from "./hud/layout";
import type { MapScene, Pose, SetScene as SetSpec } from "./story/types";
import { type CamPose, groundFootprint, lensed, lerpPose, orbitPose, projectToScreen, setFovScale } from "./three/camera";
import { HILL_WEEKS, ISLAND_A, ISLAND_B, setLocation, SHIP_HILL } from "./three/islandsLayout";
import { IslandsScene, type MapShip } from "./three/IslandsScene";
import { BOARD_FRAMES } from "./three/Boarding";
import { castPositions, SetScene, setPose } from "./three/SetScene";
import { isWhip, VIEWS } from "./three/views";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const smooth = Easing.bezier(0.65, 0, 0.35, 1);
const whipEase = Easing.bezier(0.8, 0, 0.2, 1);
const GLIDE = 34; // frames to glide the map camera between beats on the same island
const WHIP = 18; // frames for a whip pan to the other island
const HOOK_END = 60 * 30; // first minute: stronger camera moves

const isWorld = (b: TimedBeat) => b.scene.kind !== "set";
const mapSpec = (b: TimedBeat): MapScene =>
  b.scene.kind === "map" ? b.scene : { kind: "map", view: "both", weather: "sun" };

// ---------- ships ----------
const sailZ = (b: TimedBeat, frame: number) =>
  interpolate(frame, [b.start + BOARD_FRAMES, b.end + 30], [9, 30], { ...clamp, easing: Easing.inOut(Easing.quad) });

const shipsAt = (frame: number, week: number, b: TimedBeat): MapShip[] => {
  const sail = b.scene.kind === "map" ? b.scene.sail ?? [] : [];
  const make = (key: "A" | "B", c: [number, number, number]): MapShip => {
    const id = key;
    const sailing = sail.includes(key);
    const isShip = GOAL.kind === "ship";
    const gone = isShip && week > SAIL_WEEK[id] + 0.5 && !sailing;
    const onHill = isShip && key === "B" && week >= HILL_WEEKS[0] && week < HILL_WEEKS[1];
    const z = sailing ? sailZ(b, frame) : onHill ? SHIP_HILL[1] : 9;
    const rock = sailing ? 0.05 * Math.sin(frame / 9) : 0.02 * Math.sin(frame / 14 + (key === "A" ? 0 : 2));
    return { island: key, x: onHill ? SHIP_HILL[0] : c[0], z, progress: Math.round((progressAt(id, week) / GOAL.max) * 20) / 20, visible: !gone, onHill, rock: onHill ? 0 : rock };
  };
  return [make("A", ISLAND_A), make("B", ISLAND_B)];
};

// crew walking aboard during a sail beat (before the ship casts off)
const boardingFor = (b: TimedBeat, frame: number) => {
  const sail = b.scene.kind === "map" ? b.scene.sail ?? [] : [];
  if (!sail.length || GOAL.kind !== "ship") return undefined;
  const island = sail[0];
  return { island, lf: frame - b.start, shipX: island === "A" ? ISLAND_A[0] : ISLAND_B[0], shipZ: sailZ(b, frame) };
};

// yearly boat of newcomers sailing into the lagoon during an `arrive` beat
const arrivalFor = (b: TimedBeat, frame: number) => {
  const who = b.scene.kind === "map" ? b.scene.arrive?.[0] : undefined;
  if (!who) return undefined;
  const p = arrivalPath(who);
  return { x: p.x, z: interpolate(frame, [b.start, b.end], [p.from, p.to], { ...clamp, easing: Easing.out(Easing.quad) }) };
};

// ---------- map camera: always moving ----------
const beatPose = (b: TimedBeat, frame: number): CamPose => {
  const spec = mapSpec(b);
  let base = VIEWS[spec.view];
  if (spec.sail?.length) {
    // follow the ship out of the lagoon
    const z = sailZ(b, frame);
    const x = spec.sail[0] === "A" ? ISLAND_A[0] : ISLAND_B[0];
    base = { pos: [x + 8, 12, z + 13], target: [x, 0.5, z - 1], fov: 40 };
  }
  const u = interpolate(frame, [b.start, b.end], [0, 1], clamp);
  const early = b.start < HOOK_END;
  const dir = b.index % 2 ? 1 : -1;
  // alternate push-in and pull-out, with a slow orbit; harder in the first minute
  const push = early ? (dir > 0 ? 0.24 * u : 0.24 * (1 - u)) : 0.13 * u;
  return orbitPose(base, dir * (u - 0.5) * (early ? 0.3 : 0.16), push);
};

const weatherOf = (b: TimedBeat) => {
  const w = mapSpec(b).weather ?? "sun";
  return { storm: w === "storm" ? 1 : 0, dusk: w === "dusk" ? 1 : w === "ash" ? 0.6 : 0, night: w === "night" ? 1 : 0, ash: w === "ash" ? 1 : 0 };
};

// The world beat whose look the map should show at this frame
const worldBeatFor = (frame: number): TimedBeat => {
  const { beats, segments } = TIMELINE;
  const b = beatAt(frame);
  if (isWorld(b)) return b;
  const seg = segments[b.segment];
  const next = segments[seg.index + 1];
  if (next && next.kind === "world" && frame >= seg.end - IRIS) return beats[next.beats[0]];
  for (let i = b.index - 1; i >= 0; i--) if (isWorld(beats[i])) return beats[i];
  return beats[0];
};

const SKY: CamPose = VIEWS.sky;

const worldState = (frame: number) => {
  const s = worldStateRaw(frame);
  return { ...s, pose: lensed(s.pose) };
};

const worldStateRaw = (frame: number) => {
  const b = worldBeatFor(frame);
  const prev = TIMELINE.beats[b.index - 1];
  const cur = beatPose(b, frame);
  const wCur = weatherOf(b);
  // the very first shot dives in from the sky
  if (b.index === 0) {
    const t = interpolate(frame, [0, 50], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
    return { beat: b, pose: lerpPose(SKY, cur, t), ...wCur };
  }
  if (prev && isWorld(prev)) {
    const whip = isWhip(mapSpec(prev).view, mapSpec(b).view);
    const len = whip ? WHIP : GLIDE;
    const t = interpolate(frame, [b.start, b.start + len], [0, 1], { ...clamp, easing: whip ? whipEase : smooth });
    if (t < 1) {
      const wPrev = weatherOf(prev);
      let pose = lerpPose(beatPose(prev, prev.end), cur, t);
      if (whip) pose = { ...pose, pos: [pose.pos[0], pose.pos[1] + Math.sin(t * Math.PI) * 6, pose.pos[2]] };
      return {
        beat: b,
        pose,
        storm: wPrev.storm + (wCur.storm - wPrev.storm) * t,
        dusk: wPrev.dusk + (wCur.dusk - wPrev.dusk) * t,
        night: wPrev.night + (wCur.night - wPrev.night) * t,
        ash: wPrev.ash + (wCur.ash - wPrev.ash) * t,
      };
    }
  }
  return { beat: b, pose: cur, ...wCur };
};

const weekAt = (frame: number) => {
  const b = beatAt(frame);
  const prev = TIMELINE.beats[b.index - 1];
  if (!prev) return b.week;
  return interpolate(frame, [b.start, b.start + 30], [prev.week, b.week], { ...clamp, easing: smooth });
};

const campPoses = (b: TimedBeat): { A: Pose; B: Pose } => {
  const spec = mapSpec(b);
  const out: { A: Pose; B: Pose } = { A: "talk", B: "work" };
  if (spec.campPose) {
    if (spec.view.startsWith("A")) out.A = spec.campPose;
    else if (spec.view.startsWith("B")) out.B = spec.campPose;
    else out.A = out.B = spec.campPose;
  }
  return out;
};

// ---------- world (map) layer ----------
const WorldLayer = () => {
  const frame = useCurrentFrame();
  const s = worldState(frame);
  const before = worldState(Math.max(0, frame - 1));
  const speed = Math.hypot(
    s.pose.target[0] - before.pose.target[0],
    s.pose.target[2] - before.pose.target[2],
    s.pose.pos[0] - before.pose.pos[0],
  );
  const blur = Math.min(26, Math.max(0, speed - 0.7) * 7);
  const flash = flashesOf(TIMELINE).reduce((acc, f) => Math.max(acc, interpolate(frame, [f, f + 1, f + 6], [0, 1, 0], clamp)), 0) * s.storm;
  const week = weekAt(frame);
  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id="whip-blur">
          <feGaussianBlur stdDeviation={`${blur.toFixed(1)} ${(blur * 0.12).toFixed(1)}`} />
        </filter>
      </svg>
      <AbsoluteFill style={{ filter: blur > 0.5 ? "url(#whip-blur)" : undefined }}>
        <IslandsScene
          pose={s.pose}
          storm={s.storm}
          dusk={s.dusk}
          night={s.night}
          flash={flash}
          rainCenter={s.pose.target}
          ships={shipsAt(frame, week, s.beat)}
          campPose={campPoses(s.beat)}
          boarding={boardingFor(s.beat, frame)}
          alive={
            GOAL.kind === "population"
              ? { A: progressAt("A", week) / GOAL.max, B: progressAt("B", week) / GOAL.max }
              : GOAL.kind === "town"
                ? { A: Math.max(0.15, 1 - 0.9 * townAt("A", week).sick), B: Math.max(0.15, 1 - 0.9 * townAt("B", week).sick) }
                : undefined
          }
          town={GOAL.kind === "town" ? { A: townAt("A", week), B: townAt("B", week) } : undefined}
          arrival={arrivalFor(s.beat, frame)}
          palace={{ A: palaceAt("A", week), B: palaceAt("B", week) }}
          ash={s.ash}
          finish={s.beat.scene.kind === "map" ? s.beat.scene.finish : undefined}
        />
      </AbsoluteFill>
      <StormTint amount={s.storm} />
      <Flash amount={flash} />
    </AbsoluteFill>
  );
};

const worldVisible = (frame: number) => {
  const b = beatAt(frame);
  if (isWorld(b)) return true;
  const { segments } = TIMELINE;
  const seg = segments[b.segment];
  const prev = segments[seg.index - 1];
  const next = segments[seg.index + 1];
  if (prev && prev.kind === "world" && frame < seg.start + IRIS) return true;
  if (next && next.kind === "world" && frame >= seg.end - IRIS) return true;
  return false;
};

// ---------- close-up (set) segments ----------
const segSpec = (segIndex: number) => TIMELINE.beats[TIMELINE.segments[segIndex].beats[0]].scene as SetSpec;

const SetSegment = ({ segIndex }: { segIndex: number }) => {
  const local = useCurrentFrame();
  const tall = useTall();
  const { width, height } = useVideoConfig();
  const { segments, beats } = TIMELINE;
  const seg = segments[segIndex];
  const frame = seg.start + local;
  const b = beats[Math.min(seg.beats[seg.beats.length - 1], Math.max(seg.beats[0], beatAt(frame).index))];
  const spec = b.scene as SetSpec;
  const prev = segments[segIndex - 1];
  const next = segments[segIndex + 1];
  const dur = seg.end - seg.start;
  const beatStarts = seg.beats.map((i) => beats[i].start - seg.start);
  const wide = seg.beats.map((i) => beats[i].mark?.kind === "injury");

  // world <-> set: iris. set -> set: whip pan sideways.
  const fromSet = prev && prev.kind === "set";
  const toSet = next && next.kind === "set";
  const open = segIndex > 0 && !fromSet ? interpolate(local, [0, IRIS], [0, 1200], { ...clamp, easing: Easing.in(Easing.cubic) }) : 1200;
  const close = next && !toSet ? interpolate(local, [dur - IRIS, dur], [1200, 0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 1200;
  const r = Math.min(open, close);
  const sideIn = fromSet ? (segSpec(segIndex).island === "B" ? 1 : -1) : 0;
  const sideOut = toSet ? (segSpec(segIndex + 1).island === "B" ? -1 : 1) : 0;
  const slideIn = fromSet ? interpolate(local, [0, IRIS], [1, 0], { ...clamp, easing: whipEase }) : 0;
  const slideOut = toSet ? interpolate(local, [dur, dur + IRIS], [0, 1], { ...clamp, easing: whipEase }) : 0;
  const shift = sideIn * slideIn * width + sideOut * slideOut * width;
  const blurPx = Math.sin(Math.PI * Math.max(slideIn, slideOut)) * 22;

  const pose = setPose(spec, local, dur, beatStarts, wide);
  const placed = castPositions(spec);
  const tags = placed.filter((p) => p.ref.tag);
  const ring = r < 1150;
  // effect drawn on a character (injury, trembling hands, dizziness, anger)
  const markOn = b.mark ? placed.find((p) => p.ref.id === b.mark!.id) : undefined;
  const markPts = markOn
    ? (() => {
        const [x, y, z] = markOn.pos;
        const sit = markOn.ref.pose === "sit" ? -0.45 : 0;
        const feet = projectToScreen(pose, [x, y + 0.25, z + 0.2], width, height);
        const head = projectToScreen(pose, [x, y + 2.75 + sit, z], width, height);
        const hands = projectToScreen(pose, [x, y + 1.6 + sit, z + 0.5], width, height);
        const s = Math.min(1.5, Math.max(0.6, (feet.y - head.y) / 330));
        // keep the marker on screen even when the camera crops the character's legs
        return { feet: [Math.min(width - 260, Math.max(180, feet.x)), Math.min(height - 190, feet.y)] as [number, number], head: [head.x, head.y] as [number, number], hands: [hands.x, hands.y] as [number, number], s };
      })()
    : undefined;
  const shake = b.mark?.kind === "tremble" ? 5 * Math.sin(local * 2.3) * Math.sin(local * 0.7) : 0;
  return (
    <AbsoluteFill style={{ transform: `translate(${(shift + shake).toFixed(1)}px, ${(shake * 0.6).toFixed(1)}px)` }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={`set-blur-${segIndex}`}>
          <feGaussianBlur stdDeviation={`${blurPx.toFixed(1)} 0`} />
        </filter>
      </svg>
      <AbsoluteFill style={{ clipPath: `circle(${r}px at 50% 50%)`, filter: blurPx > 0.5 ? `url(#set-blur-${segIndex})` : undefined }}>
        <SetScene spec={spec} frame={local} segDur={dur} beatStarts={beatStarts} wide={wide} />
        {tags.map((p) => {
          const k = (CAST[p.ref.id]?.height ?? 1) * (p.ref.size ?? 1);
          const lying = p.ref.pose === "lie" || p.ref.pose === "sleep" || p.ref.pose === "dead";
          const head: [number, number, number] = [p.pos[0], p.pos[1] + (lying ? 1 : (p.ref.pose === "sit" ? 2.8 : p.ref.pose === "protest" ? 4.9 : 3.4) * k), p.pos[2]];
          const pt = projectToScreen(pose, head, width, height);
          const color = CAST[p.ref.id].island === "A" ? COLORS.primeros : COLORS.ultimos;
          return (
            <Sequence key={`${b.index}-${p.ref.id}`} from={b.start - seg.start} layout="none">
              <NameTag x={pt.x} y={Math.max(tall ? 420 : 190, pt.y)} text={p.ref.tag!} color={color} />
            </Sequence>
          );
        })}
        {placed
          .filter((p) => p.ref.sign)
          .map((p) => {
            // text painted on a protest sign, above the character's head
            const k = (CAST[p.ref.id]?.height ?? 1) * (p.ref.size ?? 1);
            const pt = projectToScreen(pose, [p.pos[0] + 0.6, p.pos[1] + 3.9 * k, p.pos[2] + 0.6], width, height);
            return <SignText key={`s${p.ref.id}`} x={pt.x} y={pt.y} text={p.ref.sign!} />;
          })}
        {(spec.props ?? [])
          .filter((o) => o.text)
          .map((o, i) => {
            const pt = projectToScreen(pose, [o.x, 1.7 * (o.s ?? 1), o.z], width, height);
            return <SignText key={`t${i}`} x={pt.x} y={pt.y} text={o.text!} />;
          })}
        {b.mark && markPts ? (
          <Sequence key={`m${b.index}`} from={b.start - seg.start} durationInFrames={b.end - b.start} layout="none">
            <CharacterMark kind={b.mark.kind} p={markPts} />
          </Sequence>
        ) : null}
      </AbsoluteFill>
      {ring ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: r * 2,
            height: r * 2,
            translate: "-50% -50%",
            borderRadius: "50%",
            border: "10px solid #e6c27a",
            boxShadow: "0 0 30px rgba(0,0,0,0.6)",
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

// Hand-painted text on signs and banners (pinned to the 3D position)
const SignText = ({ x, y, text }: { x: number; y: number; text: string }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      translate: "-50% -50%",
      maxWidth: 260,
      textAlign: "center",
      color: "#2b1a0c",
      fontFamily: TITLE_FONT,
      fontWeight: 900,
      fontSize: 26,
      lineHeight: 1.05,
      rotate: "-3deg",
    }}
  >
    {text}
  </div>
);

// ---------- per-beat overlays, with continuity between beats ----------
type Key = (b: TimedBeat) => string | undefined;
const K: Record<string, Key> = {
  dim: (b) => (["card", "chart", "sweep", "popup"].includes(b.scene.kind) ? "dim" : undefined),
  card: (b) => (b.scene.kind === "card" ? b.scene.title : undefined),
  chart: (b) => (b.scene.kind === "chart" ? "chart" : undefined),
  sweep: (b) => (b.scene.kind === "sweep" ? "sweep" : undefined),
  popup: (b) => (b.scene.kind === "popup" ? "popup" : undefined),
  board: (b) => (b.board ? `${b.board.mode}-${b.segment}` : undefined),
  banner: (b) => b.label?.text,
  chips: (b) => (b.chips ? JSON.stringify(b.chips) : undefined),
  ficha: (b) => b.ficha?.id,
  fx: (b) => (b.fx ? `${b.fx}-${b.names?.join() ?? ""}-${b.fxSide ?? ""}-${b.count?.join() ?? ""}-${b.fxTitle ?? ""}-${b.fx === "score" ? b.week : ""}` : undefined),
};

const BeatOverlay = ({ b }: { b: TimedBeat }) => {
  const local = useCurrentFrame();
  const { width } = useVideoConfig();
  const tall = useTall();
  const prev = TIMELINE.beats[b.index - 1];
  const next = TIMELINE.beats[b.index + 1];
  const dur = b.end - b.start;
  const week = weekAt(b.start + local);
  const s = b.scene;
  const io = (k: keyof typeof K) => {
    const mine = K[k](b);
    return { dur, enter: !prev || K[k](prev) !== mine, exit: !next || K[k](next) !== mine };
  };
  return (
    <AbsoluteFill>
      {K.dim(b) ? <Dim {...io("dim")} /> : null}
      {s.kind === "card" ? (
        <Motion {...io("card")} from="scale" origin="50% 42%">
          <Card title={s.title} sub={s.sub} tone={s.tone} />
        </Motion>
      ) : null}
      {s.kind === "chart" ? (
        <Motion {...io("chart")} from="down">
          <Chart week={week} />
        </Motion>
      ) : null}
      {s.kind === "sweep" ? (
        <Motion {...io("sweep")} from="scale">
          <SweepGrid reveal={interpolate(local, [0, dur * 0.75], [s.reveal[0], s.reveal[1]], clamp)} showResult={s.showResult} />
        </Motion>
      ) : null}
      {s.kind === "popup" ? (
        <Motion {...io("popup")} from="scale" origin="50% 46%">
          <ChoicePopup />
        </Motion>
      ) : null}
      {b.board ? (
        <Motion {...io("board")} from="right">
          <BoardPanel spec={b.board} />
        </Motion>
      ) : null}
      {b.label ? (
        <Motion {...io("banner")} from="up" delay={4}>
          <Banner text={b.label.text} color={b.label.color} />
        </Motion>
      ) : null}
      {b.chips ? <Chips chips={b.chips} {...io("chips")} /> : null}
      {b.ficha ? (
        <Motion {...io("ficha")} from="left" delay={6}>
          <FichaCard ficha={b.ficha} />
        </Motion>
      ) : null}
      {b.fx ? (
        <Motion {...io("fx")} from="right" delay={2}>
          <FxPanel kind={b.fx} names={b.names} side={b.fxSide} count={b.count} title={b.fxTitle} icon={b.fxIcon} week={b.week} works={b.works} />
        </Motion>
      ) : null}
      {b.mark?.kind === "dizzy" ? <Vignette /> : null}
      {b.stamp ? <Stamp text={b.stamp} at={10} x={width / 2} y={tall ? 860 : 500} /> : null}
      <ChunkedSubtitle text={b.text} from={b.voiceStart - b.start} frames={b.voiceFrames} />
    </AbsoluteFill>
  );
};

// ---------- HUD: progress race, minimap ----------
const HudLayer = () => {
  const frame = useCurrentFrame();
  const tall = useTall();
  const { width, height } = useVideoConfig();
  const b = beatAt(frame);
  const prev = TIMELINE.beats[b.index - 1];
  const highlight = b.progress
    ? Math.min(interpolate(frame, [b.start, b.start + 10], [prev?.progress ? 1 : 0, 1], clamp), interpolate(frame, [b.end - 10, b.end], [1, TIMELINE.beats[b.index + 1]?.progress ? 1 : 0], clamp))
    : 0;
  const week = weekAt(frame);
  let footprint: [number, number][];
  let label: string;
  if (b.scene.kind === "set") {
    const onHill = b.scene.island === "B" && week >= HILL_WEEKS[0] && week < HILL_WEEKS[1];
    const [x, z] = setLocation(b.scene.island, b.scene.set, onHill);
    const wob = 0.4 * Math.sin(frame / 20);
    footprint = [[x - 4 + wob, z - 2.5], [x + 4 + wob, z - 2.5], [x + 4 - wob, z + 2.5], [x - 4 - wob, z + 2.5]];
    label = GROUPS[b.scene.island].island;
  } else {
    const s = worldState(frame);
    footprint = groundFootprint(s.pose, width, height);
    const v = mapSpec(s.beat).view;
    label = v.startsWith("A") ? GROUPS.A.island : v.startsWith("B") ? GROUPS.B.island : LABELS.bothIslands;
  }
  return (
    <>
      <TopBar week={week} highlight={highlight} />
      {tall ? null : <Minimap footprint={footprint} label={label} />}
    </>
  );
};

export const Video = ({ variant = "main" }: { variant?: "main" | "short" }) => {
  const tall = variant === "short";
  selectTimeline(tall ? SHORT_TIMELINE : MAIN_TIMELINE);
  setFovScale(tall ? 1.55 : 1);
  const frame = useCurrentFrame();
  const { segments, beats } = TIMELINE;
  return (
    <TallContext.Provider value={tall}>
    <AbsoluteFill style={{ backgroundColor: "#0d2445" }}>
      {worldVisible(frame) ? <WorldLayer /> : null}

      {segments.map((seg) =>
        seg.kind === "set" ? (
          <Sequence
            key={seg.index}
            from={seg.start}
            durationInFrames={seg.end - seg.start + (segments[seg.index + 1]?.kind === "set" ? IRIS : 0)}
            layout="absolute-fill"
            name={`Set ${seg.key}`}
          >
            <SetSegment segIndex={seg.index} />
          </Sequence>
        ) : null,
      )}

      {beats.map((b) => (
        <Sequence key={b.index} from={b.start} durationInFrames={b.end - b.start} layout="absolute-fill" name={`Beat ${b.index + 1}`}>
          <BeatOverlay b={b} />
        </Sequence>
      ))}

      <HudLayer />

      <Audio name="Música y efectos" src={staticFile(TIMELINE.bed)} />
      {beats.map((b) =>
        b.voiceFile ? <Audio key={`v${b.index}`} name={`Voz ${b.index + 1}`} from={b.voiceStart} src={staticFile(`${TIMELINE.voiceDir}/${b.voiceFile}`)} /> : null,
      )}
    </AbsoluteFill>
    </TallContext.Provider>
  );
};
