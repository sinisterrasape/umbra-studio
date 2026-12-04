import type React from "react";
import { fmtValue, GOAL, GROUPS, LABELS, RANK_NAMES, RANK_NAMES_ALT, TASKS, WEEKS_PER_YEAR } from "../story/config";
import { Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { MAX_WEEK, progressAt, SWEEP, SWEEP_STATS } from "../sim";
import { CAST } from "../story/cast";
import type { BoardSpec, Chip, Ficha, LabelColor } from "../story/types";
import { BODY_FONT, COLORS, TITLE_FONT } from "./fonts";
import { Icon } from "./Icons";
import { useTall } from "./layout";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outBack = Easing.bezier(0.34, 1.56, 0.64, 1);
const outExpo = Easing.bezier(0.16, 1, 0.3, 1);

const colorOf = (c: LabelColor) =>
  c === "A" ? COLORS.primeros : c === "B" ? COLORS.ultimos : c === "red" ? COLORS.red : c === "yellow" ? COLORS.yellow : "#ffffff";

// ---------------------------------------------------------------------------
// Motion: every overlay enters and leaves with a bounce/slide + motion blur.
// `enter`/`exit` are false when the same element continues into the next beat.
// ---------------------------------------------------------------------------
export type MotionFrom = "scale" | "right" | "left" | "up" | "down";

export const Motion = ({
  dur,
  enter = true,
  exit = true,
  from = "scale",
  origin = "50% 50%",
  delay = 0,
  children,
}: {
  dur: number;
  enter?: boolean;
  exit?: boolean;
  from?: MotionFrom;
  origin?: string;
  delay?: number;
  children: React.ReactNode;
}) => {
  const f = useCurrentFrame();
  const lin = enter ? interpolate(f, [delay, delay + 12], [0, 1], clamp) : 1;
  const pop = enter ? interpolate(f, [delay, delay + 12], [0, 1], { ...clamp, easing: outBack }) : 1;
  const slide = enter ? interpolate(f, [delay, delay + 14], [0, 1], { ...clamp, easing: outExpo }) : 1;
  const out = exit ? interpolate(f, [dur - 9, dur], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) }) : 0;
  const opacity = Math.min(enter ? interpolate(f, [delay, delay + 5], [0, 1], clamp) : 1, 1 - out);
  const blur = (1 - lin) * 10 + out * 12;
  let transform = "";
  if (from === "scale") transform = `scale(${(0.55 + 0.45 * pop) * (1 - 0.2 * out)})`;
  if (from === "right") transform = `translateX(${(1 - slide) * 760 + out * 760}px)`;
  if (from === "left") transform = `translateX(${-(1 - slide) * 760 - out * 760}px)`;
  if (from === "up") transform = `translateY(${-(1 - slide) * 260 - out * 200}px)`;
  if (from === "down") transform = `translateY(${(1 - slide) * 260 + out * 200}px)`;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        transform,
        transformOrigin: origin,
        filter: blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : undefined,
      }}
    >
      {children}
    </div>
  );
};

// Dark veil behind cards, charts and grids (fades, never pops)
export const Dim = ({ dur, enter, exit, amount = 0.55 }: { dur: number; enter: boolean; exit: boolean; amount?: number }) => {
  const f = useCurrentFrame();
  const a = Math.min(enter ? interpolate(f, [0, 8], [0, 1], clamp) : 1, exit ? interpolate(f, [dur - 8, dur], [1, 0], clamp) : 1);
  return <div style={{ position: "absolute", inset: 0, background: `rgba(6,14,28,${amount})`, opacity: a }} />;
};

// Stat tokens that pop in one after another on the left side
export const Chips = ({ chips, dur, enter, exit }: { chips: Chip[]; dur: number; enter: boolean; exit: boolean }) => {
  const tall = useTall();
  return (
  <>
    {chips.map((c, i) => (
      <Motion key={i} dur={dur} enter={enter} exit={exit} from="left" delay={enter ? 6 + i * 9 : 0}>
        <ChipToken chip={c} top={290 + i * 92} index={i} tall={tall} />
      </Motion>
    ))}
  </>
  );
};

const ChipToken = ({ chip, top, index, tall }: { chip: Chip; top: number; index: number; tall: boolean }) => {
  const f = useCurrentFrame();
  const color = colorOf(chip.color ?? "white");
  return (
    <Interactive.Div
      name={`Chip ${chip.text}`}
      style={{
        position: "absolute",
        left: tall ? 60 : 40,
        top: tall ? top + 290 : top,
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "10px 24px 10px 12px",
        borderRadius: 40,
        background: COLORS.panel,
        border: `3px solid ${color}`,
        boxShadow: "0 6px 0 rgba(0,0,0,0.35)",
        translate: `0px ${(3 * Math.sin(f / 14 + index * 1.3)).toFixed(2)}px`,
      }}
    >
      <span
        style={{
          width: 54,
          height: 54,
          borderRadius: 27,
          background: "rgba(255,255,255,0.12)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={chip.icon} color={color} />
      </span>
      <span style={{ color, fontFamily: TITLE_FONT, fontSize: 34, letterSpacing: 1, whiteSpace: "nowrap" }}>{chip.text}</span>
    </Interactive.Div>
  );
};

// Character card: blocky portrait in the character's colours + two facts
export const FichaCard = ({ ficha }: { ficha: Ficha }) => {
  const look = CAST[ficha.id];
  const color = look.island === "A" ? COLORS.primeros : COLORS.ultimos;
  return (
    <Interactive.Div
      name={`Ficha ${look.name}`}
      style={{
        position: "absolute",
        left: 40,
        bottom: 220,
        width: 470,
        display: "flex",
        gap: 20,
        alignItems: "center",
        padding: 16,
        borderRadius: 16,
        background: COLORS.panel,
        border: `4px solid ${color}`,
        boxShadow: "0 8px 0 rgba(0,0,0,0.35)",
      }}
    >
      <div style={{ position: "relative", width: 110, height: 120, borderRadius: 10, background: `${color}33`, overflow: "hidden", flexShrink: 0 }}>
        <div style={{ position: "absolute", left: 22, top: 20, width: 66, height: 64, background: look.skin, borderRadius: 4 }} />
        {look.hairStyle !== "bald" ? <div style={{ position: "absolute", left: 18, top: 12, width: 74, height: 22, background: look.hair, borderRadius: 4 }} /> : null}
        {look.hairStyle === "bun" ? <div style={{ position: "absolute", left: 42, top: 2, width: 26, height: 16, background: look.hair, borderRadius: 4 }} /> : null}
        {look.beard ? <div style={{ position: "absolute", left: 24, top: 66, width: 62, height: 20, background: look.hair, borderRadius: 4 }} /> : null}
        {look.long || look.hairStyle === "long" ? <div style={{ position: "absolute", left: 14, top: 20, width: 10, height: 56, background: look.hair }} /> : null}
        {look.long || look.hairStyle === "long" ? <div style={{ position: "absolute", left: 86, top: 20, width: 10, height: 56, background: look.hair }} /> : null}
        <div style={{ position: "absolute", left: 36, top: 48, width: 9, height: 12, background: "#111" }} />
        <div style={{ position: "absolute", left: 65, top: 48, width: 9, height: 12, background: "#111" }} />
        {look.glasses ? <div style={{ position: "absolute", left: 30, top: 52, width: 50, height: 4, background: "#222" }} /> : null}
        <div style={{ position: "absolute", left: 12, top: 88, width: 86, height: 40, background: look.coat ? "#f4f6f8" : look.vest ?? look.shirt, borderRadius: 6 }} />
        {look.coat || look.vest ? <div style={{ position: "absolute", left: 47, top: 88, width: 16, height: 40, background: look.shirt }} /> : null}
        {look.stetho ? <div style={{ position: "absolute", left: 30, top: 86, width: 50, height: 30, border: "4px solid #2b2f36", borderTop: "none", borderRadius: "0 0 24px 24px" }} /> : null}
        {look.helmet ? <div style={{ position: "absolute", left: 14, top: 4, width: 82, height: 26, background: look.helmet, borderRadius: "30px 30px 4px 4px" }} /> : null}
        {look.helmet ? <div style={{ position: "absolute", left: 8, top: 26, width: 94, height: 7, background: look.helmet, borderRadius: 3 }} /> : null}
        {look.cap ? <div style={{ position: "absolute", left: 18, top: 8, width: 74, height: 20, background: look.cap, borderRadius: "20px 20px 2px 2px" }} /> : null}
        {look.cap ? <div style={{ position: "absolute", left: 50, top: 24, width: 50, height: 7, background: look.cap, borderRadius: 3 }} /> : null}
        {look.mask ? <div style={{ position: "absolute", left: 28, top: 62, width: 54, height: 20, background: "#9fd3ea", borderRadius: 4 }} /> : null}
        {look.cape ? <div style={{ position: "absolute", left: 6, top: 84, width: 98, height: 12, background: "#f4f1ea", borderRadius: 4 }} /> : null}
        {look.cape ? <div style={{ position: "absolute", left: 6, top: 96, width: 14, height: 30, background: look.cape }} /> : null}
        {look.cape ? <div style={{ position: "absolute", left: 90, top: 96, width: 14, height: 30, background: look.cape }} /> : null}
        {look.sash ? <div style={{ position: "absolute", left: 22, top: 104, width: 80, height: 12, background: look.sash, transform: "rotate(-30deg)" }} /> : null}
        {look.guard ? <div style={{ position: "absolute", left: 16, top: 6, width: 78, height: 26, background: "#8d969f", borderRadius: "30px 30px 4px 4px" }} /> : null}
        {look.guard ? <div style={{ position: "absolute", left: 48, top: -4, width: 14, height: 18, background: look.guard }} /> : null}
        {look.crown ? <div style={{ position: "absolute", left: 18, top: 0, width: 74, height: 22, background: look.crown, clipPath: "polygon(0 100%,0 20%,18% 55%,33% 0,50% 55%,67% 0,82% 55%,100% 20%,100% 100%)" }} /> : null}
        {(look.pattern === "plaid" && look.pattern2) ? <div style={{ position: "absolute", left: 12, top: 88, width: 86, height: 40, borderRadius: 6, backgroundImage: `repeating-linear-gradient(90deg, ${look.pattern2}aa 0 8px, transparent 8px 18px), repeating-linear-gradient(0deg, ${look.pattern2}aa 0 8px, transparent 8px 18px)` }} /> : null}
        {look.apron ? <div style={{ position: "absolute", left: 30, top: 92, width: 50, height: 36, background: look.apron, borderRadius: "6px 6px 0 0" }} /> : null}
        {look.hood ? <div style={{ position: "absolute", left: 8, top: 82, width: 94, height: 12, background: look.shirt, filter: "brightness(0.8)", borderRadius: 6 }} /> : null}
        {look.hat ? <div style={{ position: "absolute", left: 0, top: 20, width: 110, height: 9, background: look.hat, borderRadius: 4 }} /> : null}
        {look.hat ? <div style={{ position: "absolute", left: 24, top: 0, width: 62, height: 24, background: look.hat, borderRadius: "10px 10px 2px 2px", borderBottom: "5px solid #8a5a33" }} /> : null}
      </div>
      <div>
        <div style={{ color, fontFamily: TITLE_FONT, fontSize: 48, lineHeight: 1 }}>{look.name}</div>
        <div style={{ color: "white", fontFamily: BODY_FONT, fontWeight: 900, fontSize: 28, marginTop: 8 }}>{ficha.line1}</div>
        {ficha.line2 ? <div style={{ color: "rgba(255,255,255,0.75)", fontFamily: BODY_FONT, fontWeight: 800, fontSize: 24, marginTop: 4 }}>{ficha.line2}</div> : null}
        {ficha.stats?.map(([label, value]) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
            <span style={{ width: 130, color: "rgba(255,255,255,0.85)", fontFamily: BODY_FONT, fontWeight: 900, fontSize: 18 }}>{label}</span>
            <span style={{ position: "relative", width: 120, height: 14, borderRadius: 7, background: "rgba(255,255,255,0.15)", overflow: "hidden" }}>
              <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${value}%`, background: value >= 70 ? COLORS.yellow : value <= 20 ? "#ff6b6b" : color }} />
            </span>
            <span style={{ color: "white", fontFamily: TITLE_FONT, fontSize: 22 }}>{value}</span>
          </div>
        ))}
        {look.country ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8, color: "white", fontFamily: BODY_FONT, fontSize: 22 }}>
            {look.flag ? (
              <span style={{ display: "inline-flex", flexDirection: "column", width: 34, height: 22, border: "2px solid rgba(255,255,255,0.6)" }}>
                {look.flag.map((c, i) => (
                  <span key={i} style={{ flex: 1, background: c }} />
                ))}
              </span>
            ) : null}
            {look.country}
          </div>
        ) : null}
      </div>
    </Interactive.Div>
  );
};

// Banner label in the upper middle of the frame (frame is local to the beat)
export const Banner = ({ text, color }: { text: string; color: LabelColor }) => {
  const frame = useCurrentFrame();
  const tall = useTall();
  const bg = colorOf(color);
  return (
    <Interactive.Div
      name={`Banner ${text}`}
      style={{
        position: "absolute",
        left: "50%",
        top: tall ? 430 : 176,
        translate: "-50% 0",
        padding: "10px 30px",
        borderRadius: 10,
        background: bg,
        color: color === "red" ? "white" : "#0d1a2b",
        fontFamily: TITLE_FONT,
        fontSize: 44,
        letterSpacing: 1,
        whiteSpace: "nowrap",
        boxShadow: "0 6px 0 rgba(0,0,0,0.35)",
        scale: 1 + 0.015 * Math.sin(frame / 9),
      }}
    >
      {text}
    </Interactive.Div>
  );
};

// Full title card over the dimmed map
export const Card = ({ title, sub, tone = "dark" }: { title: string; sub?: string; tone?: "dark" | "red" | "gold" }) => {
  const frame = useCurrentFrame();
  const border = tone === "red" ? COLORS.red : tone === "gold" ? COLORS.yellow : COLORS.panelBorder;
  return (
    <>
      <Interactive.Div
        name={`Card ${title}`}
        style={{
          position: "absolute",
          left: "50%",
          top: "42%",
          translate: "-50% -50%",
          minWidth: 900,
          padding: "40px 60px",
          borderRadius: 18,
          background: COLORS.panel,
          border: `5px solid ${border}`,
          textAlign: "center",
          scale: 1 + 0.03 * interpolate(frame, [0, 120], [0, 1], clamp),
        }}
      >
        <div style={{ color: tone === "red" ? COLORS.red : tone === "gold" ? COLORS.yellow : "white", fontFamily: TITLE_FONT, fontSize: 92, lineHeight: 1.05 }}>
          {title}
        </div>
        {sub ? (
          <div style={{ color: "rgba(255,255,255,0.88)", fontFamily: BODY_FONT, fontWeight: 800, fontSize: 38, marginTop: 18 }}>{sub}</div>
        ) : null}
      </Interactive.Div>
    </>
  );
};

// Line chart of ship progress for both islands up to `week`
export const Chart = ({ week }: { week: number }) => {
  const W = 1240;
  const H = 560;
  const pad = { l: 80, r: 40, t: 40, b: 60 };
  const x = (w: number) => pad.l + ((W - pad.l - pad.r) * w) / MAX_WEEK;
  const lo = GOAL.min ?? 0;
  const y = (p: number) => H - pad.b - ((H - pad.t - pad.b) * (p - lo)) / (GOAL.max - lo);
  const path = (id: "A" | "B") => {
    const pts: string[] = [];
    for (let w = 0; w <= week; w += Math.max(0.25, MAX_WEEK / 200)) pts.push(`${x(w).toFixed(1)},${y(progressAt(id, w)).toFixed(1)}`);
    pts.push(`${x(week).toFixed(1)},${y(progressAt(id, week)).toFixed(1)}`);
    return `M${pts.join(" L")}`;
  };
  const pa = progressAt("A", week);
  const pb = progressAt("B", week);
  return (
    <>
      <Interactive.Div
        name="Chart"
        style={{
          position: "absolute",
          left: "50%",
          top: "55%",
          translate: "-50% -50%",
          padding: 24,
          borderRadius: 18,
          background: COLORS.panel,
          border: `4px solid ${COLORS.panelBorder}`,
        }}
      >
        <svg width={W} height={H}>
          {[0, 0.25, 0.5, 0.75, 1].map((k) => lo + (GOAL.max - lo) * k).map((p) => (
            <g key={p}>
              <line x1={pad.l} x2={W - pad.r} y1={y(p)} y2={y(p)} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />
              <text x={pad.l - 14} y={y(p) + 9} fill="rgba(255,255,255,0.7)" fontFamily={BODY_FONT} fontWeight={800} fontSize={24} textAnchor="end">
                {fmtValue(p)}
              </text>
            </g>
          ))}
          {Array.from({ length: 5 }, (_, i) => Math.round((MAX_WEEK / WEEKS_PER_YEAR / 4) * i) * WEEKS_PER_YEAR).map((w) => (
            <text key={w} x={x(w)} y={H - 18} fill="rgba(255,255,255,0.7)" fontFamily={BODY_FONT} fontWeight={800} fontSize={22} textAnchor="middle">
              {w === 0 ? LABELS.chartStart : LABELS.chartYear(w / WEEKS_PER_YEAR)}
            </text>
          ))}
          <path d={path("B")} fill="none" stroke={COLORS.ultimos} strokeWidth={6} strokeLinejoin="round" />
          <path d={path("A")} fill="none" stroke={COLORS.primeros} strokeWidth={6} strokeLinejoin="round" />
          <circle cx={x(week)} cy={y(pa)} r={10} fill={COLORS.primeros} />
          <circle cx={x(week)} cy={y(pb)} r={10} fill={COLORS.ultimos} />
          <text x={x(week) + 16} y={y(pa) - 12} fill={COLORS.primeros} fontFamily={TITLE_FONT} fontSize={30}>
            {fmtValue(pa, GOAL.unit === "%" ? 1 : 0)}
          </text>
          <text x={x(week) + 16} y={y(pb) + 34} fill={COLORS.ultimos} fontFamily={TITLE_FONT} fontSize={30}>
            {fmtValue(pb, GOAL.unit === "%" ? 1 : 0)}
          </text>
        </svg>
        <div style={{ display: "flex", gap: 40, justifyContent: "center", fontFamily: TITLE_FONT, fontSize: 30, marginTop: 6 }}>
          <span style={{ color: COLORS.primeros }}>■ {GROUPS.A.island}</span>
          <span style={{ color: COLORS.ultimos }}>■ {GROUPS.B.island}</span>
        </div>
      </Interactive.Div>
    </>
  );
};

// 10x10 grid of simulated worlds; `reveal` is 0..1 of tiles shown
export const SweepGrid = ({ reveal, showResult }: { reveal: number; showResult?: boolean }) => {
  const shown = Math.round(reveal * 100);
  const tile = 50;
  return (
    <>
      <Interactive.Div
        name="Sweep grid"
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          translate: "-50% -52%",
          padding: 28,
          borderRadius: 18,
          background: COLORS.panel,
          border: `4px solid ${COLORS.panelBorder}`,
          display: "flex",
          gap: 40,
          alignItems: "center",
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: `repeat(10, ${tile}px)`, gap: 6 }}>
          {SWEEP.map((r, i) => (
            <div
              key={r.seed}
              style={{
                width: tile,
                height: tile,
                borderRadius: 6,
                background: i < shown ? (r.winner === "B" ? COLORS.ultimos : r.winner === "A" ? COLORS.primeros : "#9e9e9e") : "rgba(255,255,255,0.08)",
              }}
            />
          ))}
        </div>
        <div style={{ width: 420, color: "white", fontFamily: TITLE_FONT }}>
          <div style={{ fontSize: 40, marginBottom: 20 }}>{LABELS.sweepTitle}</div>
          <div style={{ fontSize: 30, fontFamily: BODY_FONT, fontWeight: 800, opacity: 0.8 }}>{LABELS.sweepCounter(Math.min(100, shown))}</div>
          {showResult ? (
            <div style={{ marginTop: 30 }}>
              {/* the side with more wins goes first */}
              {(SWEEP_STATS.aWins >= SWEEP_STATS.bWins ? (["A", "B"] as const) : (["B", "A"] as const)).map((k) => (
                <div key={k} style={{ color: k === "A" ? COLORS.primeros : COLORS.ultimos, fontSize: 60 }}>{GROUPS[k].short} {k === "A" ? SWEEP_STATS.aWins : SWEEP_STATS.bWins}</div>
              ))}
              {SWEEP_STATS.ties ? <div style={{ color: "#bbb", fontSize: 40 }}>{LABELS.sweepTies ?? "EMPATES"} {SWEEP_STATS.ties}</div> : null}
            </div>
          ) : null}
        </div>
      </Interactive.Div>
    </>
  );
};

// Wooden ranking board (or task list) shown as a readable panel on the right
const RANK_POS = ["1", "2", "3", "4", "5", "", "98", "99", "100"];

export const BoardPanel = ({ spec }: { spec: BoardSpec }) => {
  const frame = useCurrentFrame();
  const tall = useTall();
  const names = spec.ikerLast ? RANK_NAMES_ALT : RANK_NAMES;
  const panel = {
    position: "absolute" as const,
    right: tall ? 150 : 70,
    top: tall ? 440 : 200,
    width: 520,
    padding: "22px 30px",
    borderRadius: 12,
    background: spec.mode === "check" ? "#b88f5c" : "#7a4e2b",
    border: "6px solid #4a2e17",
    boxShadow: "0 10px 0 rgba(0,0,0,0.35)",
  };
  if (spec.mode === "check") {
    return (
      <Interactive.Div name="Task board" style={panel}>
        <div style={{ fontFamily: TITLE_FONT, fontSize: 40, color: "#2b1a0c", marginBottom: 12 }}>{LABELS.checklistTitle}</div>
        {TASKS.map(([t, done], i) => (
          <div key={t} style={{ display: "flex", gap: 14, alignItems: "center", fontFamily: BODY_FONT, fontWeight: 900, fontSize: 30, color: "#2b1a0c", marginBottom: 6, opacity: interpolate(frame, [8 + i * 4, 14 + i * 4], [0, 1], clamp) }}>
            <span style={{ width: 34, height: 34, border: "4px solid #2b1a0c", borderRadius: 6, display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1b7f2a" }}>
              {done ? "✔" : ""}
            </span>
            {t}
          </div>
        ))}
      </Interactive.Div>
    );
  }
  return (
    <Interactive.Div name="Ranking board" style={panel}>
      <div style={{ fontFamily: TITLE_FONT, fontSize: 40, color: "#ffe2b8", marginBottom: 10 }}>{LABELS.rankTitle}</div>
      {names.map((n, i) => {
        const last = i === names.length - 1;
        const numberOpacity = spec.removing ? interpolate(frame, [20 + i * 5, 30 + i * 5], [1, 0], clamp) : 1;
        return (
          <div
            key={i}
            style={{
              position: "relative",
              display: "flex",
              gap: 18,
              fontFamily: BODY_FONT,
              fontWeight: 900,
              fontSize: 32,
              color: last ? "#ffb3a8" : "#fff4dc",
              marginBottom: 2,
            }}
          >
            <span style={{ width: 70, textAlign: "right", opacity: numberOpacity }}>{RANK_POS[i] ? `${RANK_POS[i]}.` : ""}</span>
            <span>{n}</span>
            {last && spec.crossed ? (
              <div
                style={{
                  position: "absolute",
                  left: 80,
                  top: "50%",
                  height: 7,
                  background: COLORS.red,
                  width: interpolate(frame, [20, 32], [0, 220], { ...clamp, easing: outExpo }),
                  rotate: "-4deg",
                }}
              />
            ) : null}
          </div>
        );
      })}
    </Interactive.Div>
  );
};

// Name tag pinned over a character's head
export const NameTag = ({ x, y, text, color }: { x: number; y: number; text: string; color: string }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        translate: "-50% -100%",
        padding: "4px 14px",
        borderRadius: 8,
        background: color,
        color: "#0d1a2b",
        fontFamily: TITLE_FONT,
        fontSize: 28,
        whiteSpace: "nowrap",
        boxShadow: "0 4px 0 rgba(0,0,0,0.35)",
        scale: interpolate(frame, [4, 12], [0, 1], { ...clamp, easing: outBack }),
      }}
    >
      {text}
    </div>
  );
};

// Subtitles: the line is split into chunks of up to ~56 characters, timed by length
type Word = { w: string; hl: boolean };

const chunkText = (text: string): Word[][] => {
  const words: Word[] = [];
  let hl = false;
  for (const raw of text.split(/\s+/)) {
    let w = raw;
    let open: boolean = hl;
    if (w.startsWith("*")) {
      open = true;
      w = w.slice(1);
    }
    let closeAfter = false;
    if (w.includes("*")) {
      closeAfter = true;
      w = w.replace(/\*/g, "");
    }
    words.push({ w, hl: open });
    hl = closeAfter ? false : open;
  }
  const chunks: Word[][] = [];
  let cur: Word[] = [];
  let len = 0;
  for (const word of words) {
    if (len + word.w.length > 44 && cur.length) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(word);
    len += word.w.length + 1;
    if (/[.?!…:]$/.test(word.w) && len > 24) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
  }
  if (cur.length) chunks.push(cur);
  return chunks;
};

export const ChunkedSubtitle = ({ text, from, frames }: { text: string; from: number; frames: number }) => {
  const frame = useCurrentFrame();
  const tall = useTall();
  const chunks = chunkText(text);
  const total = chunks.reduce((s, c) => s + c.reduce((n, w) => n + w.w.length + 1, 0), 0);
  let acc = from;
  let current: Word[] | null = null;
  let start = from;
  for (const c of chunks) {
    const len = (frames * c.reduce((n, w) => n + w.w.length + 1, 0)) / total;
    if (frame >= acc - 2) {
      current = c;
      start = acc;
    }
    acc += len;
  }
  if (!current || frame > from + frames + 10) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: tall ? 560 : 70,
        translate: "-50% 0",
        width: tall ? 940 : 1200,
        textAlign: "center",
        fontFamily: BODY_FONT,
        fontWeight: 900,
        fontSize: tall ? 64 : 52,
        lineHeight: 1.2,
        WebkitTextStroke: "9px #101010",
        paintOrder: "stroke fill",
        opacity: interpolate(frame, [start - 2, start + 2], [0, 1], clamp),
        scale: interpolate(frame, [start - 2, start + 5], [0.9, 1], { ...clamp, easing: outBack }),
      }}
    >
      {current.map((w, i) => (
        <span key={i} style={{ color: w.hl ? COLORS.yellow : "white" }}>
          {w.w}
          {i < current!.length - 1 ? " " : ""}
        </span>
      ))}
    </div>
  );
};
