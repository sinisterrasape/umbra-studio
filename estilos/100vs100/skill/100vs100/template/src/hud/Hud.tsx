import { Interactive, interpolate, useCurrentFrame } from "remotion";
import { EXPERIMENT, fmtValue, GOAL, GROUPS, LABELS, timeLabel } from "../story/config";
import { progressAt, statAt, HUD_STATS } from "../sim";
import { Icon, type IconName } from "./Icons";
import { BODY_FONT, COLORS, TITLE_FONT } from "./fonts";
import { useTall } from "./layout";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// One side of the competitive progress bar
type Extra = { icon: IconName; value: number; alert?: boolean; suffix?: string };
const Pill = ({ e, color }: { e: Extra; color: string }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "2px 10px 2px 6px", borderRadius: 10, background: "rgba(255,255,255,0.1)", border: `2px solid ${e.alert ? "#ff6b6b" : color}88` }}>
    <Icon name={e.icon} size={24} color={e.alert ? "#ff8a8a" : color} />
    <span style={{ color: "white", fontFamily: TITLE_FONT, fontSize: 24, minWidth: 30 }}>{String(e.value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}{e.suffix ?? ""}</span>
  </div>
);
const Race = ({ label, value, color, flip, extras = [] }: { label: string; value: number; color: string; flip?: boolean; extras?: Extra[] }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 14, flexDirection: flip ? "row-reverse" : "row" }}>
    <div style={{ width: 150, textAlign: flip ? "left" : "right", color, fontFamily: TITLE_FONT, fontSize: label.length > 10 ? Math.max(18, Math.floor(290 / label.length)) : 26, letterSpacing: label.length > 10 ? 0 : 1, whiteSpace: "nowrap" }}>{label}</div>
    <div style={{ position: "relative", width: 300, height: 26, borderRadius: 13, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          [flip ? "right" : "left"]: 0,
          width: `${Math.max(0, Math.min(100, ((value - (GOAL.min ?? 0)) / (GOAL.max - (GOAL.min ?? 0))) * 100))}%`,
          borderRadius: 13,
          background: `linear-gradient(${flip ? 270 : 90}deg, ${color}aa, ${color})`,
          boxShadow: `0 0 14px ${color}`,
        }}
      />
      {[25, 50, 75].map((m) => (
        <div key={m} style={{ position: "absolute", top: 4, bottom: 4, left: `${m}%`, width: 2, background: "rgba(0,0,0,0.25)" }} />
      ))}
    </div>
    <div style={{ width: 96, textAlign: flip ? "right" : "left", color: "white", fontFamily: TITLE_FONT, fontSize: 30 }}>
      {fmtValue(value)}
    </div>
    {extras.map((e) => (
      <Pill key={e.icon} e={e} color={color} />
    ))}
  </div>
);

// Small live counters next to each island's bar (children born, people still checking a dead phone)
const extrasFor = (id: "A" | "B", week: number): Extra[] => {
  const out: Extra[] = [];
  for (const s of HUD_STATS) {
    if (!s.islands.includes(id)) continue;
    const v = statAt(s.key, id, week);
    if (s.hideZero && v <= 0) continue;
    out.push({ icon: s.icon, value: v, alert: s.alert, suffix: s.suffix });
  }
  return out;
};

// Top HUD: experiment tag, live ship-progress race, week counter
export const TopBar = ({ week, highlight }: { week: number; highlight: number }) => {
  const frame = useCurrentFrame();
  const tall = useTall();
  const pa = progressAt("A", week);
  const pb = progressAt("B", week);
  const glow = highlight * (0.6 + 0.4 * Math.sin(frame / 5));
  return (
    <>
      <Interactive.Div
        name="Experiment tag"
        style={{
          position: "absolute",
          top: tall ? 330 : 28,
          left: tall ? 60 : 36,
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "8px 18px",
          borderRadius: 10,
          background: "rgba(10,18,32,0.72)",
          border: "2px solid rgba(255,255,255,0.18)",
          color: "white",
          fontFamily: BODY_FONT,
          fontWeight: 900,
          fontSize: 24,
          letterSpacing: 3,
        }}
      >
        <span style={{ width: 12, height: 12, borderRadius: 6, background: COLORS.red, opacity: 0.5 + 0.5 * Math.sin(frame / 6) }} />
        {EXPERIMENT}
      </Interactive.Div>
      <Interactive.Div
        name="Progress race"
        style={{
          position: "absolute",
          top: tall ? 170 : 20,
          left: "50%",
          translate: "-50% 0",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "10px 22px 12px",
          borderRadius: 14,
          background: COLORS.panel,
          border: `3px solid ${COLORS.panelBorder}`,
          boxShadow: `0 0 ${30 * glow}px ${COLORS.yellow}`,
          scale: 1 + 0.04 * glow,
        }}
      >
        <div style={{ textAlign: "center", color: COLORS.yellow, fontFamily: TITLE_FONT, fontSize: 20, letterSpacing: 3, marginBottom: -2 }}>
          {GOAL.label}
        </div>
        <Race label={GROUPS.A.short} value={pa} color={COLORS.primeros} extras={extrasFor("A", week)} />
        <Race label={GROUPS.B.short} value={pb} color={COLORS.ultimos} extras={extrasFor("B", week)} />
      </Interactive.Div>
      <Interactive.Div
        name="Week counter"
        style={{
          position: "absolute",
          top: tall ? 322 : 26,
          right: tall ? 60 : 36,
          padding: "8px 22px",
          borderRadius: 10,
          background: COLORS.wood,
          border: "3px solid #4a2e17",
          color: "#fff4dc",
          fontFamily: TITLE_FONT,
          fontSize: 34,
          minWidth: 220,
          textAlign: "center",
        }}
      >
        {timeLabel(week)}
      </Interactive.Div>
    </>
  );
};

// "Who goes home first?" choice popup (enter/exit handled by <Motion>)
export const ChoicePopup = () => {
  const frame = useCurrentFrame();
  const button = (label: string, color: string, i: number) => (
    <div
      style={{
        flex: 1,
        padding: "16px 0",
        borderRadius: 10,
        background: color,
        color: "#0d1a2b",
        fontFamily: TITLE_FONT,
        fontSize: 34,
        textAlign: "center",
        boxShadow: "0 5px 0 rgba(0,0,0,0.35)",
        scale: 1 + 0.04 * Math.max(0, Math.sin(frame / 7 + i * Math.PI)),
      }}
    >
      {label}
    </div>
  );
  return (
    <Interactive.Div
      name="Choice popup"
      style={{
        position: "absolute",
        left: "50%",
        top: "46%",
        translate: "-50% -50%",
        width: 760,
        padding: "28px 34px 34px",
        borderRadius: 16,
        background: COLORS.panel,
        border: `4px solid ${COLORS.panelBorder}`,
      }}
    >
      <div style={{ color: "white", fontFamily: TITLE_FONT, fontSize: 52, textAlign: "center", marginBottom: 24 }}>{LABELS.betQuestion}</div>
      <div style={{ display: "flex", gap: 24 }}>
        {/* optional third answer (Exp 006: «ninguno vuelve»): then the short names fit better */}
        {button(LABELS.betThird ? GROUPS.A.short : GROUPS.A.hundred, COLORS.primeros, 0)}
        {button(LABELS.betThird ? GROUPS.B.short : GROUPS.B.hundred, COLORS.ultimos, 1)}
        {LABELS.betThird ? button(LABELS.betThird, "#b0b6bf", 2) : null}
      </div>
    </Interactive.Div>
  );
};

// Red rubber-stamp text, e.g. "¡TORMENTA!"
export const Stamp = ({ text, at, x, y }: { text: string; at: number; x: number; y: number }) => {
  const frame = useCurrentFrame();
  return (
    <Interactive.Div
      name={`Stamp ${text}`}
      style={{
        position: "absolute",
        left: x,
        top: y,
        translate: "-50% -50%",
        rotate: "-8deg",
        padding: "6px 26px",
        border: `6px solid ${COLORS.red}`,
        borderRadius: 10,
        color: COLORS.red,
        background: "rgba(40,0,0,0.35)",
        fontFamily: TITLE_FONT,
        fontSize: 72,
        letterSpacing: 3,
        whiteSpace: "nowrap",
        scale: interpolate(frame, [at, at + 6], [2.2, 1], clamp),
        opacity: interpolate(frame, [at, at + 3], [0, 1], clamp),
      }}
    >
      {text}
    </Interactive.Div>
  );
};

export const Flash = ({ amount }: { amount: number }) => (
  <div style={{ position: "absolute", inset: 0, background: "white", opacity: amount * 0.55 }} />
);

export const StormTint = ({ amount }: { amount: number }) => (
  <div style={{ position: "absolute", inset: 0, background: "#0a1a33", opacity: amount * 0.25 }} />
);
