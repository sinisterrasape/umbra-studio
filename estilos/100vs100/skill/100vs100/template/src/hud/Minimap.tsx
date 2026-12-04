import { Interactive } from "remotion";
import { GROUPS } from "../story/config";
import { ISLAND_A, ISLAND_B, ISLANDS } from "../three/islandsLayout";
import type { Voxel } from "../three/voxels";
import { COLORS, TITLE_FONT } from "./fonts";

// Top-down radar of both islands; the yellow outline is what the camera is showing.
const W = 300;
const H = 170;
const X0 = -44;
const X1 = 44;
const Z0 = -24;
const Z1 = 26;
const sx = (x: number) => ((x - X0) / (X1 - X0)) * W;
const sz = (z: number) => ((z - Z0) / (Z1 - Z0)) * H;

// one cell per ground voxel, computed once
const cells = (ground: Voxel[]) => {
  const seen = new Set<string>();
  return ground.filter((v) => {
    const k = `${v.x},${v.z}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const CELLS = [...cells(ISLANDS.A.ground), ...cells(ISLANDS.B.ground)];

export const Minimap = ({ footprint, label }: { footprint: [number, number][]; label: string }) => {
  const pts = footprint.map(([x, z]) => `${sx(x).toFixed(1)},${sz(z).toFixed(1)}`).join(" ");
  const cw = (W / (X1 - X0)) * 1.05;
  const ch = (H / (Z1 - Z0)) * 1.05;
  return (
    <Interactive.Div
      name="Minimap"
      style={{
        position: "absolute",
        right: 30,
        bottom: 30,
        padding: 8,
        borderRadius: 12,
        background: "rgba(10,18,32,0.78)",
        border: `3px solid ${COLORS.panelBorder}`,
      }}
    >
      <svg width={W} height={H} style={{ display: "block", borderRadius: 6, background: "#1f5a9e" }}>
        <defs>
          <clipPath id="mm-clip">
            <rect x={0} y={0} width={W} height={H} />
          </clipPath>
        </defs>
        {[ISLAND_A, ISLAND_B].map((c, i) => (
          <circle key={i} cx={sx(c[0])} cy={sz(c[2])} r={(19 / (X1 - X0)) * W} fill="#3a86c8" />
        ))}
        {CELLS.map((v, i) => (
          <rect key={i} x={sx(v.x) - cw / 2} y={sz(v.z) - ch / 2} width={cw} height={ch} fill={v.color} />
        ))}
        <g clipPath="url(#mm-clip)">
          <polygon points={pts} fill="rgba(255,210,63,0.16)" stroke={COLORS.yellow} strokeWidth={3} strokeLinejoin="round" />
        </g>
        <text x={sx(ISLAND_A[0])} y={H - 6} fill={COLORS.primeros} fontFamily={TITLE_FONT} fontSize={15} textAnchor="middle">
          {GROUPS.A.short}
        </text>
        <text x={sx(ISLAND_B[0])} y={H - 6} fill={COLORS.ultimos} fontFamily={TITLE_FONT} fontSize={15} textAnchor="middle">
          {GROUPS.B.short}
        </text>
      </svg>
      <div style={{ marginTop: 6, textAlign: "center", color: "white", fontFamily: TITLE_FONT, fontSize: 20, letterSpacing: 2 }}>{label}</div>
    </Interactive.Div>
  );
};
