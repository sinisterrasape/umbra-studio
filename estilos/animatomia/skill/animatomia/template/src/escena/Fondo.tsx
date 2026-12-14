import React, { useMemo } from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ESTILO } from "../guion";

/** Generador pseudoaleatorio con semilla (Math.random no es determinista entre renders). */
function mulberry32(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Mota = { x: number; y: number; r: number; blur: number; op: number; vx: number; vy: number; fase: number };

function motas(n: number, semilla: number, grande: boolean): Mota[] {
  const rnd = mulberry32(semilla);
  return Array.from({ length: n }, () => ({
    x: rnd(),
    y: rnd(),
    r: grande ? 40 + rnd() * 70 : 4 + rnd() * 22,
    blur: grande ? 18 + rnd() * 20 : 1 + rnd() * 7,
    op: grande ? 0.04 + rnd() * 0.06 : 0.05 + rnd() * 0.22,
    vx: (rnd() - 0.5) * 0.0012,
    vy: -0.0004 - rnd() * 0.0009,
    fase: rnd() * Math.PI * 2,
  }));
}

const Capa: React.FC<{ lista: Mota[] }> = ({ lista }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <>
      {lista.map((m, i) => {
        const x = (((m.x + m.vx * frame) % 1) + 1) % 1;
        const y = (((m.y + m.vy * frame) % 1) + 1) % 1;
        const parpadeo = 0.75 + 0.25 * Math.sin(frame * 0.05 + m.fase);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x * width - m.r,
              top: y * height - m.r,
              width: m.r * 2,
              height: m.r * 2,
              borderRadius: "50%",
              background: ESTILO.bokeh,
              opacity: m.op * parpadeo,
              filter: `blur(${m.blur}px)`,
            }}
          />
        );
      })}
    </>
  );
};

/** Fondo de estudio sin horizonte: degradado radial + bokeh cian tenue detrás del animal. */
export const Fondo: React.FC = () => {
  const lista = useMemo(() => motas(55, 11, false), []);
  return (
    <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 70% 75% at 50% 45%, ${ESTILO.fondoCentro} 0%, #0A2530 45%, ${ESTILO.fondoBorde} 100%)` }}>
      <Capa lista={lista} />
    </div>
  );
};

/** Unas pocas motas grandes y muy desenfocadas delante, para dar profundidad. */
export const BokehDelante: React.FC = () => {
  const lista = useMemo(() => motas(6, 29, true), []);
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <Capa lista={lista} />
    </div>
  );
};

export const Viñeta: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse 85% 85% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,6,10,0.55) 100%)" }} />
);
