import { Easing, Interactive, interpolate, useCurrentFrame } from "remotion";
import { GROUPS, LABELS, WEEKS_PER_YEAR } from "../story/config";
import { CHECKS, checksAt, progressAt } from "../sim";
import { Icon, type IconName } from "./Icons";
import type { FxKind, Mark } from "../story/types";
import { COLORS, TITLE_FONT } from "./fonts";
import { useTall } from "./layout";

// Animated pictograms that act out a line of narration. Frame is local to the beat.
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const outBack = Easing.bezier(0.34, 1.56, 0.64, 1);
const pop = (f: number, at: number, len = 10) => interpolate(f, [at, at + len], [0, 1], { ...clamp, easing: outBack });

const FishShape = ({ color = "#ff9f43", bone = false }: { color?: string; bone?: boolean }) =>
  bone ? (
    <g stroke="white" strokeWidth={4} strokeLinecap="round" fill="none">
      <circle cx={-26} cy={0} r={9} />
      <path d="M-17 0H22M22 0l10-10M22 0l10 10M-8 -10v20M2 -12v24M12 -10v20" />
    </g>
  ) : (
    <g>
      <path d="M-34 0C-20 -18 10 -20 22 0 10 20 -20 18 -34 0Z" fill={color} />
      <path d="M20 0 36 -14V14Z" fill={color} />
      <circle cx={-20} cy={-3} r={3.5} fill="#1b1b1b" />
      <path d="M-6 -8c4 4 4 12 0 16" stroke="rgba(0,0,0,0.25)" strokeWidth={3} fill="none" />
    </g>
  );

const Panel = ({ title, color, children, h = 220 }: { title: string; color: string; children: React.ReactNode; h?: number }) => {
  const tall = useTall();
  return (
  <Interactive.Div
    name={`Fx ${title}`}
    style={{
      position: "absolute",
      right: tall ? 150 : 60,
      top: tall ? 600 : h > 300 ? 150 : 230,
      width: 440,
      padding: "18px 20px 14px",
      borderRadius: 18,
      background: COLORS.panel,
      border: `4px solid ${color}`,
      boxShadow: "0 8px 0 rgba(0,0,0,0.35)",
      textAlign: "center",
    }}
  >
    <svg width={400} height={h} viewBox={`-200 ${-h / 2} 400 ${h}`} style={{ display: "block" }}>
      {children}
    </svg>
    <div style={{ color, fontFamily: TITLE_FONT, fontSize: 34, marginTop: 6 }}>{title}</div>
  </Interactive.Div>
  );
};

// 0:12 — dinner: a plate, the fish eaten down to the bone, steam rising
const Dinner = () => {
  const f = useCurrentFrame();
  const eat = interpolate(f, [18, 48], [0, 1], clamp);
  return (
    <Panel title={LABELS.fx.dinner} color={COLORS.ultimos}>
      <ellipse cx={0} cy={30} rx={150 * pop(f, 0)} ry={48 * pop(f, 0)} fill="#e9e3d6" />
      <ellipse cx={0} cy={30} rx={110 * pop(f, 0)} ry={32 * pop(f, 0)} fill="#d4ccbb" />
      <g transform={`translate(0 22) scale(${2 * pop(f, 8)})`} opacity={1 - eat}>
        <FishShape />
      </g>
      <g transform={`translate(0 22) scale(${2 * pop(f, 8)})`} opacity={eat}>
        <FishShape bone />
      </g>
      {[-50, 0, 50].map((x, i) => {
        const y = -20 - ((f * 1.6 + i * 25) % 80);
        return <path key={i} d={`M${x} ${y + 30}c-10 -12 10 -18 0 -30`} stroke="white" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.6 * (1 - (-y - 20) / 80) * pop(f, 14)} />;
      })}
      {[-170, 170].map((x, i) => (
        <g key={i} transform={`translate(${x} 40) scale(${pop(f, 20 + i * 6)})`}>
          <path d="M0 -40c10 14 22 20 22 36a22 22 0 0 1-44 0c0-12 8-18 10-26 4 8 8 10 10 10 0-8-4-12 2-20z" fill={COLORS.ultimos} transform={`scale(${1 + 0.08 * Math.sin(f / 3 + i)})`} />
        </g>
      ))}
    </Panel>
  );
};

// 0:50 — three fish, one after the other, then the x3 counter
const Fish3 = () => {
  const f = useCurrentFrame();
  const n = Math.min(3, Math.floor(Math.max(0, f - 6) / 12) + (f >= 6 ? 1 : 0));
  return (
    <Panel title={LABELS.fx.fish(n)} color={COLORS.ultimos}>
      <path d={`M-200 70 ${Array.from({ length: 9 }, (_, i) => `Q${-175 + i * 50} ${55 + 10 * Math.sin(f / 6 + i)} ${-150 + i * 50} 70`).join(" ")}`} stroke="#58c3ef" strokeWidth={8} fill="none" />
      {[0, 1, 2].map((i) => {
        const at = 6 + i * 12;
        const p = pop(f, at, 12);
        const jump = interpolate(f, [at, at + 12], [60, 0], { ...clamp, easing: Easing.out(Easing.quad) });
        return (
          <g key={i} transform={`translate(${-110 + i * 110} ${-10 + jump}) rotate(${-20 + 20 * p}) scale(${1.5 * p})`}>
            <FishShape color={i === 1 ? "#cfd8dc" : "#ff9f43"} />
          </g>
        );
      })}
      <g transform={`translate(150 -60) rotate(-10) scale(${pop(f, 42)})`}>
        <text y={22} fill={COLORS.yellow} fontFamily={TITLE_FONT} fontSize={64} textAnchor="middle">
          x3
        </text>
      </g>
    </Panel>
  );
};

// 1:36 — bamboo canes slide in one by one, lash together into a raft, build bar fills
const Raft = () => {
  const f = useCurrentFrame();
  const build = interpolate(f, [6, 70], [0, 1], clamp);
  return (
    <Panel title={LABELS.fx.raft(Math.round(build * 100))} color={COLORS.ultimos}>
      {Array.from({ length: 7 }, (_, i) => {
        const at = 6 + i * 7;
        const y = interpolate(f, [at, at + 10], [-160, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
        return (
          <g key={i} transform={`translate(${-120 + i * 40} ${y})`} opacity={interpolate(f, [at, at + 3], [0, 1], clamp)}>
            <rect x={-15} y={-70} width={30} height={140} rx={14} fill="#a5c95a" />
            {[-35, 5, 40].map((k) => (
              <rect key={k} x={-15} y={k} width={30} height={5} fill="#6f8f2e" />
            ))}
          </g>
        );
      })}
      {[-40, 40].map((y, i) => (
        <rect key={i} x={-150} y={y - 5} width={300 * interpolate(f, [58, 70], [0, 1], clamp)} height={10} rx={5} fill="#8a5a33" />
      ))}
      <rect x={-150} y={88} width={300} height={14} rx={7} fill="rgba(255,255,255,0.15)" />
      <rect x={-150} y={88} width={300 * build} height={14} rx={7} fill={COLORS.ultimos} />
    </Panel>
  );
};

// 1:54 — the tide rising and falling, and the tally scratched on a stone
const Tide = () => {
  const f = useCurrentFrame();
  const level = 10 * Math.sin(f / 10);
  const marks = Math.min(42, Math.floor(interpolate(f, [10, 90], [0, 42], clamp)));
  const wave = Array.from({ length: 11 }, (_, i) => `${-190 + i * 18},${40 + level + 6 * Math.sin(f / 5 + i)}`).join(" ");
  return (
    <Panel title={LABELS.fx.tide(marks)} color={COLORS.ultimos}>
      <polyline points={wave} stroke="#58c3ef" strokeWidth={8} fill="none" strokeLinejoin="round" />
      <path d={`M-190 ${40 + level}h180v70h-180z`} fill="#58c3ef33" />
      <g transform={`translate(-100 ${-40 + level})`}>
        <path d="M0 -30v40M-12 -18 0 -30 12 -18" stroke={COLORS.yellow} strokeWidth={6} fill="none" opacity={level < 0 ? 1 : 0.3} strokeLinecap="round" />
        <path d="M30 -30v40M18 -2 30 10 42 -2" stroke={COLORS.yellow} strokeWidth={6} fill="none" opacity={level >= 0 ? 1 : 0.3} strokeLinecap="round" />
      </g>
      <path d="M20 100 30 -70 110 -95 190 -60 185 100z" fill="#8b8f94" stroke="#6d7176" strokeWidth={4} />
      {Array.from({ length: marks }, (_, i) => {
        const group = Math.floor(i / 5);
        const k = i % 5;
        const gx = 45 + (group % 4) * 34;
        const gy = -50 + Math.floor(group / 4) * 50;
        return k < 4 ? (
          <line key={i} x1={gx + k * 6} y1={gy} x2={gx + k * 6} y2={gy + 32} stroke="white" strokeWidth={3.5} strokeLinecap="round" />
        ) : (
          <line key={i} x1={gx - 4} y1={gy + 26} x2={gx + 24} y2={gy + 6} stroke="white" strokeWidth={3.5} strokeLinecap="round" />
        );
      })}
    </Panel>
  );
};

// 2:40 — the sea sweeps the fish reserves away
const FishLost = () => {
  const f = useCurrentFrame();
  const sweep = interpolate(f, [16, 46], [-260, 260], { ...clamp, easing: Easing.inOut(Easing.quad) });
  return (
    <Panel title={LABELS.fx.fishLost} color={COLORS.red}>
      {[0, 1, 2, 3, 4].map((i) => {
        const x0 = -150 + i * 75;
        const hit = sweep > x0 - 40;
        const dx = hit ? (sweep - x0 + 40) * 1.4 : 0;
        return (
          <g key={i} transform={`translate(${x0 + dx} ${-20 - (hit ? dx * 0.25 : 0)}) rotate(${hit ? dx * 0.6 : 0}) scale(${pop(f, i * 2)})`} opacity={hit ? Math.max(0, 1 - dx / 200) : 1}>
            <FishShape />
          </g>
        );
      })}
      <path d={`M${sweep - 300} 110 L${sweep - 300} 30 Q${sweep - 120} 10 ${sweep - 40} -50 Q${sweep} -80 ${sweep + 20} -40 Q${sweep - 10} 0 ${sweep + 40} 30 L${sweep + 40} 110 Z`} fill="#58c3ef" opacity={0.9} />
      <text x={0} y={95} fill={COLORS.red} fontFamily={TITLE_FONT} fontSize={60} textAnchor="middle" opacity={interpolate(f, [44, 50], [0, 1], clamp)}>
        −100%
      </text>
    </Panel>
  );
};

// Dead phone: black screen, empty battery blinking red, no signal bars
const DeadPhone = () => {
  const f = useCurrentFrame();
  const blink = Math.floor(f / 8) % 2 === 0 ? 1 : 0.25;
  return (
    <Panel title={LABELS.fx.deadPhone} color={COLORS.red}>
      <g transform={`scale(${pop(f, 0)})`}>
        <rect x={-55} y={-100} width={110} height={200} rx={16} fill="#26282c" stroke="#555a63" strokeWidth={5} />
        <rect x={-45} y={-82} width={90} height={160} rx={6} fill="#0b0c10" />
        <rect x={-18} y={86} width={36} height={5} rx={2} fill="#555a63" />
        <g opacity={blink}>
          <rect x={-26} y={-20} width={46} height={24} rx={4} fill="none" stroke={COLORS.red} strokeWidth={5} />
          <rect x={20} y={-13} width={6} height={10} fill={COLORS.red} />
          <rect x={-22} y={-16} width={5} height={16} fill={COLORS.red} />
        </g>
        <text x={0} y={36} fill={COLORS.red} fontFamily={TITLE_FONT} fontSize={30} textAnchor="middle" opacity={blink}>0%</text>
      </g>
      <g transform={`translate(130 0) scale(${pop(f, 10)})`} stroke="white" strokeWidth={8} strokeLinecap="round">
        {[0, 1, 2, 3].map((i) => (
          <line key={i} x1={-36 + i * 24} y1={40} x2={-36 + i * 24} y2={30 - i * 22} opacity={0.35} />
        ))}
        <line x1={-50} y1={-60} x2={50} y2={50} stroke={COLORS.red} strokeWidth={10} />
      </g>
      <g transform={`translate(-130 0) scale(${pop(f, 18)})`}>
        <text y={-10} fill="white" fontFamily={TITLE_FONT} fontSize={30} textAnchor="middle">SEÑAL</text>
        <text y={34} fill={COLORS.red} fontFamily={TITLE_FONT} fontSize={44} textAnchor="middle">0</text>
      </g>
    </Panel>
  );
};

// Baby names popping out of cradles, one after the other
const BabyNames = ({ names, color }: { names: string[]; color: string }) => {
  const f = useCurrentFrame();
  const n = names.length;
  return (
    <Panel title={LABELS.fx.babies} color={color}>
      {names.map((name, i) => {
        const at = 4 + i * 10;
        const p = pop(f, at, 12);
        if (n > 1) {
          const y = -70 + (140 * i) / (n - 1);
          return (
            <g key={i} transform={`translate(-120 ${y})`}>
              <g transform={`scale(${p * 0.75})`}>
                <path d="M-38 10h76l-10 30h-56z" fill="#b07a45" />
                <rect x={-30} y={-6} width={60} height={18} rx={8} fill="#f2f2f2" />
                <circle cx={0} cy={-14} r={15} fill="#e8b48a" />
              </g>
              <text x={50} y={14} fill={color} fontFamily={TITLE_FONT} fontSize={40} opacity={interpolate(f, [at + 4, at + 9], [0, 1], clamp)}>
                {name}
              </text>
            </g>
          );
        }
        return (
          <g key={i} transform="translate(0 -10)">
            <g transform={`scale(${p})`}>
              <path d="M-38 10h76l-10 30h-56z" fill="#b07a45" />
              <rect x={-30} y={-6} width={60} height={18} rx={8} fill="#f2f2f2" />
              <circle cx={0} cy={-14} r={15} fill="#e8b48a" />
              <circle cx={-5} cy={-16} r={2.4} fill="#1b1b1b" />
              <circle cx={5} cy={-16} r={2.4} fill="#1b1b1b" />
            </g>
            <text y={-42} fill={color} fontFamily={TITLE_FONT} fontSize={n > 3 ? 26 : 32} textAnchor="middle" opacity={interpolate(f, [at + 4, at + 9], [0, 1], clamp)}>
              {name}
            </text>
          </g>
        );
      })}
    </Panel>
  );
};

// Years of school: two bars growing (A vs B)
const School = () => {
  const f = useCurrentFrame();
  const bar = (i: number, years: number, label: string, color: string) => {
    const w = interpolate(f, [8 + i * 6, 40 + i * 6], [0, years], { ...clamp, easing: Easing.out(Easing.cubic) });
    return (
      <g transform={`translate(-170 ${-45 + i * 80})`}>
        <text x={0} y={-12} fill={color} fontFamily={TITLE_FONT} fontSize={28}>{label}</text>
        <rect x={0} y={0} width={300} height={30} rx={15} fill="rgba(255,255,255,0.12)" />
        <rect x={0} y={0} width={25 * w} height={30} rx={15} fill={color} />
        <text x={315} y={26} fill="white" fontFamily={TITLE_FONT} fontSize={30}>{Math.round(w)}</text>
      </g>
    );
  };
  return (
    <Panel title={LABELS.fx.school} color={COLORS.yellow}>
      {bar(0, 12, LABELS.fx.schoolA, COLORS.primeros)}
      {bar(1, 6, LABELS.fx.schoolB, COLORS.ultimos)}
    </Panel>
  );
};

// Counter of skilled workers going up (count = [from, to]) with hammers piling up
const Workers = ({ count, color }: { count: [number, number]; color: string }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [8, 60], count, { ...clamp, easing: Easing.out(Easing.quad) }));
  const shown = Math.round((v / 100) * 30);
  return (
    <Panel title={LABELS.fx.workers} color={color}>
      {Array.from({ length: 30 }, (_, i) => (
        <g key={i} transform={`translate(${-160 + (i % 10) * 34} ${-70 + Math.floor(i / 10) * 40})`} opacity={i < shown ? 1 : 0.15}>
          <circle cx={0} cy={-8} r={7} fill={i < shown ? color : "white"} />
          <path d="M-10 14c0-8 4-13 10-13s10 5 10 13" fill={i < shown ? color : "white"} />
        </g>
      ))}
      <text x={0} y={95} fill="white" fontFamily={TITLE_FONT} fontSize={56} textAnchor="middle">{v}</text>
    </Panel>
  );
};

// ---------------------------------------------------------------------------
// Exp 005 (v2.3) panels
// ---------------------------------------------------------------------------
const Person = ({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx={0} cy={-10} r={7} fill={color} />
    <path d="M-10 12c0-8 4-13 10-13s10 5 10 13z" fill={color} />
  </g>
);

// Secret buttons: names = labels ("?" hides it), count = [pressed before, pressed after this beat]
const Buttons = ({ names, count }: { names: string[]; count: [number, number] }) => {
  const f = useCurrentFrame();
  const n = names.length;
  const [before, after] = count;
  const gap = 360 / n;
  const clickAt = (i: number) => 18 + (i - before) * 22;
  // cursor travels to each button being pressed now
  const target = Math.min(after - 1, Math.max(before, before + Math.floor((f - 4) / 22)));
  const cx = -180 + gap * (target + 0.5);
  const showCursor = after > before && f < clickAt(after - 1) + 16;
  return (
    <Panel title={LABELS.fx.buttons} color={COLORS.red}>
      {names.map((label, i) => {
        const pressing = i >= before && i < after;
        const down = i < before || (pressing && f >= clickAt(i));
        const press = pressing ? interpolate(f, [clickAt(i), clickAt(i) + 3, clickAt(i) + 8], [0, 1, 0.6], clamp) : down ? 0.6 : 0;
        const x = -180 + gap * (i + 0.5);
        const flash = pressing ? interpolate(f, [clickAt(i), clickAt(i) + 2, clickAt(i) + 14], [0, 1, 0], clamp) : 0;
        return (
          <g key={i} transform={`translate(${x} 0)`}>
            <circle cx={0} cy={0} r={70 * flash + 1} fill={COLORS.red} opacity={0.35 * flash} />
            <rect x={-48} y={6} width={96} height={30} rx={6} fill="#3d4450" />
            <ellipse cx={0} cy={6 + press * 10} rx={38} ry={14} fill={down ? "#8a1c1c" : COLORS.red} />
            <rect x={-38} y={-14 + press * 10} width={76} height={20} fill={down ? "#8a1c1c" : COLORS.red} />
            <ellipse cx={0} cy={-14 + press * 10} rx={38} ry={14} fill={down ? "#b02a2a" : "#ff6b6b"} />
            <text y={80} fill={down ? COLORS.red : "white"} fontFamily={TITLE_FONT} fontSize={n > 2 ? 24 : 30} textAnchor="middle">
              {label}
            </text>
          </g>
        );
      })}
      {showCursor ? (
        <g transform={`translate(${interpolate(f, [0, 14], [190, cx], { ...clamp, easing: Easing.out(Easing.cubic) }) + 10} ${-6 + (f % 22 > 14 ? 6 : 0)})`}>
          <path d="M0 0v34l9-8 7 15 6-3-7-14h12z" fill="white" stroke="#111" strokeWidth={3} />
        </g>
      ) : null}
    </Panel>
  );
};

// Year-end scoreboard, read from sim.ts at this beat's month (counts up from the month before)
const Score = ({ week }: { week: number }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [6, 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const val = (id: "A" | "B") => Math.round(progressAt(id, week - 1) + (progressAt(id, week) - progressAt(id, week - 1)) * k);
  const a = val("A");
  const b = val("B");
  const lead = a === b ? COLORS.yellow : a > b ? COLORS.primeros : COLORS.ultimos;
  const col = (id: "A" | "B", v: number, x: number) => (
    <g transform={`translate(${x} 0) scale(${pop(f, id === "A" ? 2 : 8)})`}>
      <text y={-50} fill={id === "A" ? COLORS.primeros : COLORS.ultimos} fontFamily={TITLE_FONT} fontSize={28} textAnchor="middle">{GROUPS[id].short}</text>
      <text y={30} fill="white" fontFamily={TITLE_FONT} fontSize={86} textAnchor="middle">{v}</text>
    </g>
  );
  return (
    <Panel title={LABELS.fx.score(Math.round(week / WEEKS_PER_YEAR))} color={lead}>
      {col("A", a, -100)}
      {col("B", b, 100)}
      <text y={10} fill="rgba(255,255,255,0.5)" fontFamily={TITLE_FONT} fontSize={40} textAnchor="middle">–</text>
      <text y={92} fill={lead} fontFamily={TITLE_FONT} fontSize={30} textAnchor="middle" opacity={interpolate(f, [36, 44], [0, 1], clamp)}>
        {a === b ? "EMPATE" : `+${Math.abs(a - b)} ${GROUPS[a > b ? "A" : "B"].short}`}
      </text>
    </Panel>
  );
};

// Boat of newcomers: count = [stay, leave]
const Arrivals = ({ count, color }: { count: [number, number]; color: string }) => {
  const f = useCurrentFrame();
  const [stay, leave] = count;
  const boatX = interpolate(f, [0, 18], [-260, -110], { ...clamp, easing: Easing.out(Easing.cubic) });
  const shown = Math.round(interpolate(f, [20, 55], [0, stay], clamp));
  const gone = Math.round(interpolate(f, [30, 60], [0, leave], clamp));
  return (
    <Panel title={LABELS.fx.arrivals} color={color}>
      <g transform={`translate(${boatX} 20)`}>
        <path d="M-70 0h140l-24 36h-92z" fill="#8a5a33" />
        <rect x={-4} y={-80} width={8} height={80} fill="#5c3a20" />
        <path d="M4 -76l50 56H4z" fill="#f2ead8" />
        {[-45, -22].map((x) => (
          <Person key={x} x={x} y={-6} color="white" s={0.9} />
        ))}
      </g>
      {Array.from({ length: Math.min(12, Math.ceil(stay / 3)) }, (_, i) => (
        <Person key={i} x={-20 + (i % 6) * 30} y={-40 + Math.floor(i / 6) * 42} color={color} s={0.85 * pop(f, 20 + i * 2)} />
      ))}
      <text x={60} y={60} fill={color} fontFamily={TITLE_FONT} fontSize={36} textAnchor="middle">+{shown} {LABELS.fx.stay}</text>
      {leave > 0 ? (
        <text x={60} y={98} fill={COLORS.red} fontFamily={TITLE_FONT} fontSize={30} textAnchor="middle" opacity={interpolate(f, [30, 36], [0, 1], clamp)}>
          −{gone} {LABELS.fx.leave}
        </text>
      ) : null}
    </Panel>
  );
};

// Generic big counter: icon + number counting [from, to] + a row of little people
const Counter = ({ title, icon, count, color }: { title: string; icon: IconName; count: [number, number]; color: string }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [8, 50], count, { ...clamp, easing: Easing.out(Easing.quad) }));
  const per = Math.max(1, Math.ceil(Math.max(count[0], count[1]) / 30));
  const dots = Math.round(v / per);
  return (
    <Panel title={title} color={color}>
      <foreignObject x={-190} y={-100} width={110} height={110}>
        <div style={{ transform: `scale(${pop(f, 0)})` }}>
          <Icon name={icon} size={104} color={color} />
        </div>
      </foreignObject>
      <text x={70} y={-12} fill="white" fontFamily={TITLE_FONT} fontSize={v >= 10000 ? 72 : 96} textAnchor="middle">{fmtNum(v)}</text>
      {Array.from({ length: Math.min(30, Math.max(dots, 0)) }, (_, i) => (
        <Person key={i} x={-175 + (i % 15) * 25} y={50 + Math.floor(i / 15) * 38} color={color} s={0.7} />
      ))}
    </Panel>
  );
};

// Spanish number format: 9.452 · 1,89 (the decimals of the target decide the decimals shown)
export const fmtNum = (target: number, v = target) => {
  const dec = Number.isInteger(target) ? 0 : Math.round(target * 10) === target * 10 ? 1 : 2;
  const [i, d] = v.toFixed(dec).split(".");
  return i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : "");
};

// ---------------- Exp 006 panels ----------------
// Two plates: count = [left portions, right portions] (e.g. guards 1,25 vs people 1), names = [left label, right label]
const Ration = ({ title, names, count }: { title: string; names: string[]; count: [number, number] }) => {
  const f = useCurrentFrame();
  const plate = (i: number) => {
    const k = count[i] / Math.max(count[0], count[1]);
    const x = i ? 100 : -100;
    const color = i ? COLORS.ultimos : COLORS.yellow;
    return (
      <g key={i} transform={`translate(${x} -10)`} opacity={pop(f, i * 8)}>
        <ellipse cx={0} cy={30} rx={80} ry={24} fill="#e8e8e8" />
        <ellipse cx={0} cy={26} rx={62} ry={16} fill="#cfd4da" />
        {Array.from({ length: Math.max(1, Math.round(6 * k)) }, (_, j) => (
          <g key={j} transform={`translate(${(j % 3 - 1) * 36} ${12 - Math.floor(j / 3) * 26}) scale(0.55)`} opacity={pop(f, 10 + i * 8 + j * 3)}>
            <FishShape />
          </g>
        ))}
        <text x={0} y={-60} fill={color} fontFamily={TITLE_FONT} fontSize={44} textAnchor="middle">×{fmtNum(count[i])}</text>
        <text x={0} y={90} fill="white" fontFamily={TITLE_FONT} fontSize={26} textAnchor="middle">{names[i]}</text>
      </g>
    );
  };
  return <Panel title={title} color={COLORS.yellow}>{[plate(0), plate(1)]}</Panel>;
};

// Ballot box with papers dropping in and a tally for each candidate (names) with its votes (count)
const Vote = ({ title, names, count, color }: { title: string; names: string[]; count: [number, number]; color: string }) => {
  const f = useCurrentFrame();
  const total = Math.max(1, count[0] + count[1]);
  return (
    <Panel title={title} color={color}>
      <rect x={-185} y={-30} width={110} height={90} rx={6} fill="#e9eef3" />
      <rect x={-185} y={-36} width={110} height={10} fill={color} />
      <rect x={-150} y={-34} width={40} height={5} fill="#111" />
      {Array.from({ length: 4 }, (_, i) => {
        const y = ((f * 2.4 + i * 26) % 100) - 120;
        return <rect key={i} x={-140 + (i % 2) * 10} y={y} width={22} height={28} fill="#fbfbf5" stroke="#999" opacity={y < -40 ? 1 : 0} />;
      })}
      {names.slice(0, 2).map((n, i) => {
        const w = interpolate(f, [10 + i * 6, 46 + i * 6], [0, count[i] / total], { ...clamp, easing: Easing.out(Easing.cubic) });
        const win = count[i] >= count[1 - i];
        return (
          <g key={i} transform={`translate(-55 ${-70 + i * 90})`}>
            <text x={0} y={0} fill={win ? COLORS.yellow : "white"} fontFamily={TITLE_FONT} fontSize={28}>{n}</text>
            <rect x={0} y={12} width={230} height={30} rx={15} fill="rgba(255,255,255,0.12)" />
            <rect x={0} y={12} width={230 * w} height={30} rx={15} fill={win ? color : "#8a9099"} />
            <text x={240} y={36} fill="white" fontFamily={TITLE_FONT} fontSize={26} textAnchor="end">{Math.round(w * 100)}%</text>
          </g>
        );
      })}
    </Panel>
  );
};

// Two lives side by side: names = [left text, right text]; each text can use "|" to break lines
const Compare = ({ title, names }: { title: string; names: string[] }) => {
  const f = useCurrentFrame();
  const col = (i: number) => {
    const color = i ? COLORS.ultimos : COLORS.primeros;
    const lines = (names[i] ?? "").split("|");
    return (
      <g key={i} transform={`translate(${i ? 5 : -195} -100)`} opacity={pop(f, i * 12)}>
        <rect x={0} y={0} width={190} height={210} rx={12} fill={`${color}22`} stroke={color} strokeWidth={3} />
        <text x={95} y={34} fill={color} fontFamily={TITLE_FONT} fontSize={26} textAnchor="middle">{i ? GROUPS.B.short : GROUPS.A.short}</text>
        {lines.map((l, j) => (
          <text key={j} x={95} y={78 + j * 36} fill="white" fontFamily={TITLE_FONT} fontSize={Math.min(24, Math.floor(290 / Math.max(1, l.length)))} textAnchor="middle">{l}</text>
        ))}
      </g>
    );
  };
  return <Panel title={title} color={COLORS.yellow}>{[col(0), col(1)]}</Panel>;
};

// Palace vs ship: both silhouettes scaled by their cost in worker-weeks (count = [palace, ship])
const PalaceShip = ({ title, count }: { title: string; count: [number, number] }) => {
  const f = useCurrentFrame();
  const g = interpolate(f, [6, 40], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const max = Math.max(count[0], count[1]);
  const ks = Math.sqrt(count[1] / max), kp = Math.sqrt(count[0] / max);
  return (
    <Panel title={title} color={COLORS.ultimos}>
      <g transform={`translate(-95 40) scale(${ks})`}>
        <path d="M-80 0h160l-25 35h-110z" fill="#8a5a33" />
        <rect x={-4} y={-110} width={8} height={110} fill="#5c3a20" />
        <path d="M6 -105l60 70H6z" fill="#f2ead8" />
      </g>
      <text x={-95} y={100} fill="white" fontFamily={TITLE_FONT} fontSize={26} textAnchor="middle">BARCO {fmtNum(count[1])}</text>
      <g transform={`translate(95 75) scale(${kp * g})`}>
        <rect x={-70} y={-90} width={140} height={90} fill="#e3d9bf" />
        <rect x={-90} y={-130} width={36} height={130} fill="#d6caa8" />
        <rect x={54} y={-130} width={36} height={130} fill="#d6caa8" />
        <path d="M-96 -130l22 -34 22 34zM48 -130l24 -34 24 34z" fill="#b3262f" />
        <rect x={-18} y={-45} width={36} height={45} fill="#5c3a20" />
        <path d="M-30 -90l30 -40 30 40z" fill="#b3262f" />
        <rect x={-2} y={-160} width={4} height={30} fill="#bdbdbd" />
        <rect x={2} y={-160} width={20} height={12} fill="#ffd23f" />
      </g>
      <text x={95} y={100} fill={COLORS.yellow} fontFamily={TITLE_FONT} fontSize={26} textAnchor="middle">PALACIO {fmtNum(Math.round(count[0] * g))}</text>
    </Panel>
  );
};

// Two bars A vs B: names = [label A, label B, unit?], count = [a, b]
const Bars = ({ title, names, count }: { title: string; names: string[]; count: [number, number] }) => {
  const f = useCurrentFrame();
  const max = Math.max(count[0], count[1], 1);
  const bar = (i: number) => {
    const target = count[i];
    const w = interpolate(f, [8 + i * 6, 40 + i * 6], [0, target], { ...clamp, easing: Easing.out(Easing.cubic) });
    const color = i ? COLORS.ultimos : COLORS.primeros;
    return (
      <g key={i} transform={`translate(-180 ${-50 + i * 85})`}>
        <text x={0} y={-12} fill={color} fontFamily={TITLE_FONT} fontSize={28}>{names[i]}</text>
        <rect x={0} y={0} width={270} height={34} rx={17} fill="rgba(255,255,255,0.12)" />
        <rect x={0} y={0} width={(270 * w) / max} height={34} rx={17} fill={color} />
        <text x={282} y={29} fill="white" fontFamily={TITLE_FONT} fontSize={32}>
          {fmtNum(target, w)}{names[2] ? ` ${names[2]}` : ""}
        </text>
      </g>
    );
  };
  return <Panel title={title} color={COLORS.yellow}>{[bar(0), bar(1)]}</Panel>;
};

// Water filter: dirty drops fall through stone, sand, charcoal and the boiler and come out clean
const Filter = () => {
  const f = useCurrentFrame();
  const layers = ["#8b8f94", "#e9d39a", "#2b2b2b", "#b5532f"];
  return (
    <Panel title={LABELS.fx.filter} color="#4aa3df">
      {layers.map((c, i) => (
        <g key={i} opacity={pop(f, i * 5)}>
          <rect x={-150} y={-90 + i * 40} width={150} height={38} fill={c} />
          <text x={20} y={-62 + i * 40} fill="white" fontFamily={TITLE_FONT} fontSize={24}>{LABELS.fx.filterLayers[i]}</text>
        </g>
      ))}
      <rect x={-152} y={-92} width={154} height={164} fill="none" stroke="#5f666e" strokeWidth={5} />
      {Array.from({ length: 6 }, (_, i) => {
        const y = ((f * 3 + i * 32) % 200) - 100;
        const clean = y > 70;
        return <path key={i} transform={`translate(${-110 + (i % 3) * 35} ${y})`} d="M0 -10c5 7 8 10 8 14a8 8 0 0 1-16 0c0-4 3-7 8-14z" fill={y < -90 ? "#6b8e23" : clean ? "#4aa3df" : "rgba(255,255,255,0.35)"} />;
      })}
      <text x={-75} y={100} fill="#4aa3df" fontFamily={TITLE_FONT} fontSize={22} textAnchor="middle" opacity={interpolate(f, [30, 40], [0, 1], clamp)}>AGUA LIMPIA</text>
    </Panel>
  );
};

// Fuse box: smokes twice, then the bulb lights up
const Fuse = () => {
  const f = useCurrentFrame();
  const puff = (at: number) => interpolate(f, [at, at + 6, at + 22], [0, 1, 0], clamp);
  const on = interpolate(f, [62, 68], [0, 1], clamp);
  return (
    <Panel title={LABELS.fx.fuse} color={COLORS.yellow}>
      <rect x={-170} y={-60} width={120} height={140} rx={8} fill="#9aa0a6" />
      <rect x={-140} y={-30} width={60} height={80} fill="#3d4450" />
      {[10, 36].map((at, i) => (
        <g key={i} opacity={puff(at)}>
          <circle cx={-110} cy={-80 - (f - at) * 1.5} r={26} fill="#666" />
          <circle cx={-90} cy={-100 - (f - at) * 1.5} r={20} fill="#888" />
          <path d="M-115 -20l10 15-8 2 10 15" stroke={COLORS.yellow} strokeWidth={5} fill="none" />
        </g>
      ))}
      <text x={-110} y={110} fill={COLORS.red} fontFamily={TITLE_FONT} fontSize={30} textAnchor="middle" opacity={interpolate(f, [36, 42], [0, 1], clamp)}>×2</text>
      <g transform="translate(90 -10)">
        {on > 0 ? Array.from({ length: 8 }, (_, i) => <line key={i} x1={0} y1={0} x2={Math.cos((i * Math.PI) / 4) * 90} y2={Math.sin((i * Math.PI) / 4) * 90} stroke={COLORS.yellow} strokeWidth={6} opacity={on * 0.7} />) : null}
        <circle cx={0} cy={0} r={46} fill={on > 0 ? "#ffe08a" : "#6d7176"} />
        <rect x={-20} y={44} width={40} height={30} fill="#9aa0a6" />
      </g>
    </Panel>
  );
};

// Quiz: names = options, count = [index of the answer] to reveal it
const Quiz = ({ title, names, answer }: { title: string; names: string[]; answer?: number }) => {
  const f = useCurrentFrame();
  const gap = 380 / names.length;
  const reveal = answer !== undefined ? interpolate(f, [24, 32], [0, 1], clamp) : 0;
  return (
    <Panel title={title} color={COLORS.yellow}>
      {names.map((o, i) => {
        const x = -190 + gap * (i + 0.5);
        const right = answer === i;
        return (
          <g key={i} transform={`translate(${x} 0) scale(${pop(f, i * 5) * (right ? 1 + 0.25 * reveal : 1)})`} opacity={answer !== undefined && !right ? 1 - 0.65 * reveal : 1}>
            <rect x={-52} y={-52} width={104} height={104} rx={14} fill={right && reveal > 0 ? "#2bb673" : "rgba(255,255,255,0.12)"} stroke={COLORS.yellow} strokeWidth={4} />
            <text y={22} fill="white" fontFamily={TITLE_FONT} fontSize={64} textAnchor="middle">{o}</text>
          </g>
        );
      })}
    </Panel>
  );
};

// ---------------- Exp 007 panels (v2.5) ----------------
// The 10 town boxes of both islands at this month (checksAt in sim.ts). Boxes ticked during this beat pop in,
// lost ones show a red cross. names = boxes to highlight (e.g. ["GRANERO"]).
const Checks = ({ week, names }: { week: number; names: string[] }) => {
  const f = useCurrentFrame();
  const now = { A: checksAt("A", week), B: checksAt("B", week) };
  const before = { A: checksAt("A", week - 1.5), B: checksAt("B", week - 1.5) };
  const box = (id: "A" | "B", i: number, x: number, y: number) => {
    const on = now[id][i];
    const was = before[id][i];
    const color = id === "A" ? COLORS.primeros : COLORS.ultimos;
    const k = on && !was ? pop(f, 10 + i * 2) : on ? 1 : 0;
    const lost = !on && was;
    return (
      <g key={id + i} transform={`translate(${x} ${y})`}>
        <rect x={-13} y={-13} width={26} height={26} rx={5} fill="rgba(255,255,255,0.1)" stroke={lost ? COLORS.red : `${color}aa`} strokeWidth={3} />
        {on ? <path d="M-8 0l6 6 11-13" stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" transform={`scale(${k})`} /> : null}
        {lost ? <path d="M-8 -8l16 16M8 -8l-16 16" stroke={COLORS.red} strokeWidth={5} strokeLinecap="round" opacity={0.6 + 0.4 * Math.sin(f / 4)} /> : null}
      </g>
    );
  };
  const nA = now.A.filter(Boolean).length;
  const nB = now.B.filter(Boolean).length;
  return (
    <Panel title={`${GROUPS.A.short} ${nA} – ${nB} ${GROUPS.B.short}`} color={nA === nB ? COLORS.yellow : nA > nB ? COLORS.primeros : COLORS.ultimos} h={400}>
      <text x={70} y={-178} fill={COLORS.primeros} fontFamily={TITLE_FONT} fontSize={20} textAnchor="middle" {...(GROUPS.A.short.length > 7 ? { textLength: 78, lengthAdjust: "spacingAndGlyphs" } : {})}>{GROUPS.A.short}</text>
      <text x={150} y={-178} fill={COLORS.ultimos} fontFamily={TITLE_FONT} fontSize={20} textAnchor="middle" {...(GROUPS.B.short.length > 7 ? { textLength: 78, lengthAdjust: "spacingAndGlyphs" } : {})}>{GROUPS.B.short}</text>
      {CHECKS.map((label, i) => {
        const y = -148 + i * 34;
        const hi = names.includes(label);
        return (
          <g key={label}>
            {hi ? <rect x={-195} y={y - 16} width={390} height={32} rx={6} fill={COLORS.yellow} opacity={0.18 + 0.12 * Math.sin(f / 5)} /> : null}
            <text x={-185} y={y + 8} fill={hi ? COLORS.yellow : "white"} fontFamily={TITLE_FONT} fontSize={24}>{label}</text>
            {box("A", i, 70, y)}
            {box("B", i, 150, y)}
          </g>
        );
      })}
    </Panel>
  );
};

// Steps that appear one after another with arrows (names, up to 4)
const Sequence = ({ title, names, color, icon }: { title: string; names: string[]; color: string; icon?: IconName }) => {
  const f = useCurrentFrame();
  const n = Math.max(1, names.length);
  const gap = 400 / n;
  return (
    <Panel title={title} color={color}>
      {names.map((label, i) => {
        const at = 6 + i * 16;
        const x = -200 + gap * (i + 0.5);
        return (
          <g key={i}>
            <g transform={`translate(${x} -10) scale(${pop(f, at)})`}>
              <circle r={42} fill={`${color}33`} stroke={color} strokeWidth={4} />
              <text y={14} fill="white" fontFamily={TITLE_FONT} fontSize={40} textAnchor="middle">{i + 1}</text>
            </g>
            <text x={x} y={68} fill="white" fontFamily={TITLE_FONT} fontSize={Math.min(26, Math.floor((gap * 0.95) / (0.72 * Math.max(1, label.length))))} textAnchor="middle" opacity={pop(f, at + 4)}>{label}</text>
            {i < n - 1 ? <path d={`M${x + 48} -10h${gap - 96}`} stroke={color} strokeWidth={5} markerEnd="" opacity={interpolate(f, [at + 8, at + 14], [0, 1], clamp)} /> : null}
            {i < n - 1 ? <path d={`M${x + gap - 56} -20l10 10-10 10`} stroke={color} strokeWidth={5} fill="none" opacity={interpolate(f, [at + 8, at + 14], [0, 1], clamp)} /> : null}
          </g>
        );
      })}
      {icon ? (
        <foreignObject x={-24} y={-108} width={48} height={48}>
          <Icon name={icon} size={44} color={color} />
        </foreignObject>
      ) : null}
    </Panel>
  );
};

// Light meters: % of people with electricity on each island, with the goal line (count = [A, B], names[0] = goal %)
const Power = ({ title, count, goal }: { title: string; count: [number, number]; goal: number }) => {
  const f = useCurrentFrame();
  const bar = (i: number) => {
    const target = count[i];
    const v = interpolate(f, [8 + i * 6, 44 + i * 6], [0, target], { ...clamp, easing: Easing.out(Easing.cubic) });
    const color = i ? COLORS.ultimos : COLORS.primeros;
    const x = i ? 70 : -70;
    const H = 170;
    const ok = v >= goal;
    return (
      <g key={i} transform={`translate(${x} 0)`}>
        <rect x={-38} y={-95} width={76} height={H} rx={10} fill="rgba(255,255,255,0.1)" />
        <rect x={-38} y={-95 + H * (1 - v / 100)} width={76} height={(H * v) / 100} rx={10} fill={color} />
        <text y={-104} fill={ok ? COLORS.yellow : "white"} fontFamily={TITLE_FONT} fontSize={34} textAnchor="middle">{Math.round(v)}%</text>
        <text y={102} fill={color} fontFamily={TITLE_FONT} fontSize={22} textAnchor="middle">{GROUPS[i ? "B" : "A"].short}</text>
        <g transform={`translate(0 ${-95 + H * (1 - v / 100) - 4}) scale(${ok ? 1 + 0.15 * Math.sin(f / 3) : 0})`}>
          <circle r={9} fill={COLORS.yellow} />
        </g>
      </g>
    );
  };
  const gy = -95 + 170 * (1 - goal / 100);
  return (
    <Panel title={title} color={COLORS.yellow}>
      {[bar(0), bar(1)]}
      <line x1={-125} x2={150} y1={gy} y2={gy} stroke={COLORS.yellow} strokeWidth={4} strokeDasharray="12 8" />
      <text x={-196} y={gy + 8} fill={COLORS.yellow} fontFamily={TITLE_FONT} fontSize={22} textAnchor="start">{goal}%</text>
    </Panel>
  );
};

// v2.6 (Exp 008): how hard people work. Horizontal gauges 0-100 with a dashed "NORMAL = 100" mark at the end;
// names = labels (up to 3), values = count or works. Colour: side of the label (A/B) or red when ≤ 20.
const Work = ({ title, names, values, side }: { title: string; names: string[]; values: number[]; side?: "A" | "B" }) => {
  const f = useCurrentFrame();
  const n = Math.min(3, values.length);
  const gap = n === 1 ? 0 : n === 2 ? 88 : 70;
  const dy = n === 1 ? 0 : 16; // room for the "NORMAL = 100" mark above the first row
  const W = 250;
  const rows = Array.from({ length: n }, (_, i) => {
    const target = values[i];
    const v = interpolate(f, [8 + i * 8, 44 + i * 8], [0, target], { ...clamp, easing: Easing.out(Easing.cubic) });
    const color = target <= 20 ? COLORS.red : side ? (side === "B" ? COLORS.ultimos : COLORS.primeros) : n === 2 ? (i ? COLORS.ultimos : COLORS.primeros) : COLORS.yellow;
    const y = (i - (n - 1) / 2) * gap + dy;
    return (
      <g key={i} transform={`translate(-185 ${y})`}>
        <text x={0} y={-14} fill="white" fontFamily={TITLE_FONT} fontSize={n === 3 ? 24 : 28}>{names[i] ?? ""}</text>
        <rect x={0} y={0} width={W} height={34} rx={8} fill="rgba(255,255,255,0.12)" />
        <rect x={0} y={0} width={(W * Math.min(100, v)) / 100} height={34} rx={8} fill={color} />
        <text x={W + 14} y={30} fill={color} fontFamily={TITLE_FONT} fontSize={40}>{Math.round(v)}</text>
      </g>
    );
  });
  const top = -((n - 1) / 2) * gap - 52 + dy;
  const bottom = ((n - 1) / 2) * gap + 40 + dy;
  return (
    <Panel title={title} color={COLORS.yellow} h={n === 3 ? 260 : 220}>
      {rows}
      <line x1={-185 + W} x2={-185 + W} y1={top} y2={bottom} stroke={COLORS.yellow} strokeWidth={4} strokeDasharray="8 6" />
      <text x={-185 + W - 6} y={top - 4} fill={COLORS.yellow} fontFamily={TITLE_FONT} fontSize={20} textAnchor="end">NORMAL = 100</text>
    </Panel>
  );
};

// ---------------- Exp 009 (v2.7) ----------------
// Big cheque: names = [payee, concept, stamp?], count = [amount in dollars] (animated up), fxSide colours the frame.
// A third name stamps it in red across the paper (e.g. «RECHAZADO»).
const Cheque = ({ title, names, amount, color }: { title: string; names: string[]; amount: number; color: string }) => {
  const f = useCurrentFrame();
  const v = Math.round(interpolate(f, [8, 44], [0, amount], { ...clamp, easing: Easing.out(Easing.quad) }));
  const st = names[2] ? interpolate(f, [52, 60], [2.2, 1], { ...clamp, easing: Easing.out(Easing.quad) }) : 0;
  return (
    <Panel title={title} color={color}>
      <g opacity={pop(f, 0)}>
        <rect x={-190} y={-92} width={380} height={170} rx={8} fill="#f3f7ec" stroke={color} strokeWidth={5} />
        <rect x={-190} y={-92} width={380} height={30} rx={8} fill={color} opacity={0.35} />
        <text x={-176} y={-70} fill="#2b2f36" fontFamily={TITLE_FONT} fontSize={20}>BANCO DE LA ISLA</text>
        <text x={-176} y={-30} fill="#5f666e" fontFamily={TITLE_FONT} fontSize={20}>PÁGUESE A:</text>
        <text x={-66} y={-30} fill="#1b1b1b" fontFamily={TITLE_FONT} fontSize={26}>{names[0] ?? ""}</text>
        <rect x={-176} y={-14} width={352} height={52} rx={4} fill="white" stroke="#bdbdbd" strokeWidth={2} />
        <text x={0} y={28} fill="#1f6b2e" fontFamily={TITLE_FONT} fontSize={v >= 10000000 ? 46 : 52} textAnchor="middle">${fmtNum(v)}</text>
        <text x={-176} y={66} fill="#5f666e" fontFamily={TITLE_FONT} fontSize={20}>{names[1] ?? ""}</text>
        <path d="M60 64c12-14 22 6 34-6s18 4 30-4" stroke="#1d3557" strokeWidth={3} fill="none" />
      </g>
      {names[2] ? (
        <g transform={`translate(0 -6) rotate(-14) scale(${st})`} opacity={st ? 1 : 0}>
          <rect x={-150} y={-34} width={300} height={68} rx={6} fill="none" stroke="#e63946" strokeWidth={7} />
          <text x={0} y={18} fill="#e63946" fontFamily={TITLE_FONT} fontSize={50} textAnchor="middle">{names[2]}</text>
        </g>
      ) : null}
    </Panel>
  );
};

export const FxPanel = ({ kind, names, side, count, title, icon, week = 0, works }: { kind: FxKind; names?: string[]; side?: "A" | "B"; count?: [number, number] | [number]; title?: string; icon?: IconName; week?: number; works?: number[] }) => {
  const color = side === "B" ? COLORS.ultimos : COLORS.primeros;
  const c2 = (count?.length === 2 ? count : undefined) as [number, number] | undefined;
  if (kind === "work") return <Work title={title ?? LABELS.fx.work} names={names ?? []} values={works ?? (count as number[] | undefined) ?? [0]} side={side} />;
  if (kind === "cheque") return <Cheque title={title ?? LABELS.fx.cheque} names={names ?? []} amount={count?.[0] ?? 0} color={side ? color : COLORS.yellow} />;
  if (kind === "checks") return <Checks week={week} names={names ?? []} />;
  if (kind === "sequence") return <Sequence title={title ?? ""} names={names ?? []} color={side ? color : COLORS.yellow} icon={icon} />;
  if (kind === "power") return <Power title={title ?? LABELS.fx.power} count={c2 ?? [0, 0]} goal={Number(names?.[0] ?? 75)} />;
  if (kind === "buttons") return <Buttons names={names ?? ["?", "?"]} count={c2 ?? [0, 0]} />;
  if (kind === "score") return <Score week={week} />;
  if (kind === "arrivals") return <Arrivals count={c2 ?? [0, 0]} color={color} />;
  if (kind === "counter") return <Counter title={title ?? ""} icon={icon ?? "people"} count={c2 ?? [0, count?.[0] ?? 0]} color={side ? color : COLORS.red} />;
  if (kind === "bars") return <Bars title={title ?? ""} names={names ?? [GROUPS.A.short, GROUPS.B.short]} count={c2 ?? [0, 0]} />;
  if (kind === "filter") return <Filter />;
  if (kind === "fuse") return <Fuse />;
  if (kind === "quiz") return <Quiz title={title ?? LABELS.fx.quiz} names={names ?? []} answer={count?.[0]} />;
  if (kind === "ration") return <Ration title={title ?? ""} names={names ?? ["", ""]} count={c2 ?? [1, 1]} />;
  if (kind === "vote") return <Vote title={title ?? ""} names={names ?? ["", ""]} count={c2 ?? [1, 1]} color={side ? color : COLORS.primeros} />;
  if (kind === "compare") return <Compare title={title ?? ""} names={names ?? ["", ""]} />;
  if (kind === "palaceShip") return <PalaceShip title={title ?? ""} count={c2 ?? [1, 1]} />;
  if (kind === "deadPhone") return <DeadPhone />;
  if (kind === "babyNames") return <BabyNames names={names ?? []} color={color} />;
  if (kind === "school") return <School />;
  if (kind === "workers") return <Workers count={c2 ?? [0, 100]} color={color} />;
  if (kind === "dinner") return <Dinner />;
  if (kind === "fish3") return <Fish3 />;
  if (kind === "raft") return <Raft />;
  if (kind === "tide") return <Tide />;
  return <FishLost />;
};

// ---------------------------------------------------------------------------
// Effects drawn on a character. x/y are screen pixels of the character's feet (fx, fy),
// hands (hx, hy) and head (tx, ty); `s` scales with distance to the camera.
// ---------------------------------------------------------------------------
export type MarkPoints = { feet: [number, number]; hands: [number, number]; head: [number, number]; s: number };

export const CharacterMark = ({ kind, p }: { kind: Mark["kind"]; p: MarkPoints }) => {
  const f = useCurrentFrame();
  const appear = pop(f, 4, 12);
  if (kind === "injury") {
    const [x, y] = p.feet;
    const pulse = 1 + 0.15 * Math.sin(f / 3);
    return (
      <div style={{ position: "absolute", left: x, top: y, scale: appear * p.s }}>
        <svg width={220} height={220} viewBox="-110 -110 220 220" style={{ position: "absolute", left: -110, top: -110, overflow: "visible" }}>
          <circle r={36 * pulse} fill="rgba(255,59,59,0.35)" stroke={COLORS.red} strokeWidth={6} />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            return <line key={i} x1={Math.cos(a) * 48} y1={Math.sin(a) * 48} x2={Math.cos(a) * (66 + 6 * pulse)} y2={Math.sin(a) * (66 + 6 * pulse)} stroke={COLORS.red} strokeWidth={7} strokeLinecap="round" />;
          })}
          <g transform="translate(70 -80)">
            <circle r={28} fill={COLORS.red} />
            <text y={14} fill="white" fontFamily={TITLE_FONT} fontSize={42} textAnchor="middle">!</text>
          </g>
        </svg>
        <div style={{ position: "absolute", left: 50, top: -30, whiteSpace: "nowrap", color: "white", background: COLORS.red, padding: "4px 14px", borderRadius: 8, fontFamily: TITLE_FONT, fontSize: 28 }}>
          {LABELS.injury}
        </div>
      </div>
    );
  }
  if (kind === "tremble") {
    const [x, y] = p.hands;
    const jx = 4 * Math.sin(f * 2.7);
    return (
      <div style={{ position: "absolute", left: x + jx, top: y, scale: appear * p.s }}>
        <svg width={300} height={200} viewBox="-150 -100 300 200" style={{ position: "absolute", left: -150, top: -100, overflow: "visible" }}>
          {[1, 2, 3].map((k) => (
            <g key={k} stroke="white" strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.5 + 0.5 * Math.sin(f / 2 + k)}>
              <path d={`M${-50 - k * 22} -30q-14 30 0 60`} />
              <path d={`M${50 + k * 22} -30q14 30 0 60`} />
            </g>
          ))}
        </svg>
      </div>
    );
  }
  if (kind === "dizzy") {
    const [x, y] = p.head;
    return (
      <div style={{ position: "absolute", left: x, top: y, scale: appear * p.s }}>
        <svg width={260} height={160} viewBox="-130 -80 260 160" style={{ position: "absolute", left: -130, top: -80, overflow: "visible" }}>
          <ellipse rx={90} ry={26} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={3} strokeDasharray="8 10" />
          {[0, 1, 2, 3].map((i) => {
            const a = f / 6 + (i / 4) * Math.PI * 2;
            const sx = Math.cos(a) * 90;
            const sy = Math.sin(a) * 26;
            return (
              <path
                key={i}
                transform={`translate(${sx} ${sy}) rotate(${f * 8}) scale(${0.8 + 0.3 * Math.sin(a)})`}
                d="M0 -18 5 -6 18 -6 8 2 12 15 0 7 -12 15 -8 2 -18 -6 -5 -6z"
                fill={i % 2 ? COLORS.yellow : "white"}
              />
            );
          })}
        </svg>
      </div>
    );
  }
  // angry: speech bubble with grawlix and steam puffs
  const [x, y] = p.head;
  const shake = 3 * Math.sin(f * 1.9);
  return (
    <div style={{ position: "absolute", left: x + 40 * p.s, top: y - 40 * p.s, scale: appear * p.s, transformOrigin: "0 100%" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          translate: `${shake}px 0`,
          padding: "10px 22px",
          borderRadius: 22,
          background: "white",
          color: COLORS.red,
          fontFamily: TITLE_FONT,
          fontSize: 52,
          whiteSpace: "nowrap",
          boxShadow: "0 6px 0 rgba(0,0,0,0.3)",
        }}
      >
        #%&!
        <div style={{ position: "absolute", left: 10, bottom: -18, width: 0, height: 0, borderTop: "22px solid white", borderRight: "22px solid transparent" }} />
      </div>
      {[0, 1, 2].map((i) => {
        const t = ((f + i * 10) % 30) / 30;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: -70 - i * 26,
              bottom: 10 + t * 70,
              width: 26 + t * 20,
              height: 26 + t * 20,
              borderRadius: "50%",
              background: "rgba(235,235,235,0.85)",
              opacity: 1 - t,
            }}
          />
        );
      })}
    </div>
  );
};

// Dark pulsing edges for the fainting moment
export const Vignette = () => {
  const f = useCurrentFrame();
  const a = interpolate(f, [0, 20], [0, 1], clamp) * (0.75 + 0.25 * Math.sin(f / 8));
  return <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, transparent 25%, rgba(0,0,0,0.55) 60%, rgba(0,0,0,0.95) 100%)", opacity: a }} />;
};
