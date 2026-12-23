// Recursos de pantalla de la referencia que no son etiquetas: sellos de impacto, cotas, corchetes de enfoque y lupa.
// Todos entran en `en` y se van en `fin` (o al acabar su tiempo por defecto) con un fundido corto.
import React from "react";
import { interpolate, OffthreadVideo, spring, staticFile, useVideoConfig } from "remotion";
import * as THREE from "three";
import { ESTILO, type Actor, type Enfoque, type Lupa as TLupa, type Medida, type Sello as TSello } from "../guion";
import { aPantalla } from "../escena/camara";
import { transformActor } from "../escena/Animales";
import { estadoMantis } from "../escena/estado";
import { CONDENSADA, SANS } from "./fuentes";

const SALIDA = 0.25;

/** Opacidad de entrada/salida y si se ve. `local` en fotogramas del plano. */
function vida(local: number, fps: number, en: number, fin: number) {
  const i = Math.round(en * fps);
  const f = Math.round(fin * fps);
  if (local < i || local >= f + Math.round(SALIDA * fps)) return null;
  return { t: local - i, sale: interpolate(local, [f, f + Math.round(SALIDA * fps)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) };
}

const DURA: Record<NonNullable<TSello["tipo"]>, number> = { caja: 2.6, gigante: 2.2, contador: 3.2, neon: 3.5 };

/** Sello de impacto: entra con golpe (escala 1,5 → 1 con rebote). */
export const Sello: React.FC<{ s: TSello; local: number }> = ({ s, local }) => {
  const { fps, width, height } = useVideoConfig();
  const tipo = s.tipo ?? "caja";
  const v = vida(local, fps, s.en, s.fin ?? s.en + DURA[tipo]);
  if (!v) return null;
  const [fondo, tinta] = ESTILO.sello[s.color ?? (tipo === "gigante" ? "lima" : "amarillo")];
  const golpe = spring({ frame: v.t, fps, config: { damping: 9, stiffness: 260 } });
  const escala = interpolate(golpe, [0, 1], [1.55, 1]);
  const [px, py] = s.pos ?? (tipo === "contador" ? [0.84, 0.12] : tipo === "gigante" ? [0.2, 0.2] : [0.2, 0.16]);
  const base: React.CSSProperties = {
    position: "absolute",
    left: px * width,
    top: py * height,
    transform: `translate(-50%, -50%) rotate(${s.giro ?? (tipo === "caja" ? -3 : 0)}deg) scale(${escala})`,
    opacity: Math.min(golpe * 1.6, 1) * v.sale,
    whiteSpace: "nowrap",
  };
  if (tipo === "gigante") {
    return (
      <div style={{ ...base, fontFamily: SANS, fontWeight: 800, fontSize: s.tam ?? 150, color: fondo, letterSpacing: "0.02em", textShadow: "0 6px 0 rgba(0,0,0,0.35), 0 0 40px rgba(0,0,0,0.45)", WebkitTextStroke: "3px rgba(10,16,8,0.55)" }}>
        {s.texto}
      </div>
    );
  }
  if (tipo === "contador") {
    return (
      <div style={{ ...base, display: "flex", alignItems: "center", gap: 14, padding: "10px 24px", borderRadius: 10, background: "rgba(10, 16, 24, 0.82)", fontFamily: SANS }}>
        <span style={{ fontFamily: CONDENSADA, fontWeight: 800, fontSize: (s.tam ?? 64) * 1.5, color: fondo, lineHeight: 1 }}>{s.numero ?? ""}</span>
        <span style={{ fontWeight: 800, fontSize: s.tam ?? 64, color: "#FFFFFF", letterSpacing: "0.04em" }}>{s.texto}</span>
      </div>
    );
  }
  if (tipo === "neon") {
    // se enciende a tirones los primeros 0,5 s, como un cartel de neón
    const parpadeo = v.t < 0.5 * fps ? ([0, 1, 0.2, 1, 0.4, 1][Math.floor(v.t / 3) % 6] ?? 1) : 1;
    const rosa = "#FF5FA8";
    return (
      <div style={{ ...base, opacity: base.opacity as number * parpadeo, padding: "18px 34px", borderRadius: 18, border: `5px solid ${rosa}`, boxShadow: `0 0 18px ${rosa}, inset 0 0 18px ${rosa}`, background: "rgba(20, 6, 16, 0.55)", textAlign: "center", fontFamily: SANS, fontWeight: 800 }}>
        <div style={{ color: "#FFE45C", fontSize: s.tam ?? 58, letterSpacing: "0.06em", textShadow: "0 0 14px #FFB800" }}>{s.texto}</div>
        {s.sub ? <div style={{ color: "#FFE9F5", fontSize: (s.tam ?? 58) * 0.62, letterSpacing: "0.3em", textShadow: `0 0 12px ${rosa}` }}>{s.sub}</div> : null}
      </div>
    );
  }
  return (
    <div style={{ ...base, padding: "8px 22px 10px", borderRadius: 6, background: fondo, color: tinta, fontFamily: SANS, fontWeight: 800, fontSize: s.tam ?? 62, letterSpacing: "0.02em", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" }}>
      {s.texto}
    </div>
  );
};

/** Cota entre dos puntos 3D: la línea crece en 0,6 s, con topes en los extremos y el texto al lado. */
export const Cota: React.FC<{ m: Medida; local: number; global: number }> = ({ m, local, global }) => {
  const { fps, width, height } = useVideoConfig();
  const v = vida(local, fps, m.en, m.fin ?? 99);
  if (!v) return null;
  const [x0, y0] = aPantalla(global, new THREE.Vector3(...m.desde), width, height);
  const [x1f, y1f] = aPantalla(global, new THREE.Vector3(...m.hasta), width, height);
  const k = interpolate(v.t, [0, 0.6 * fps], [0, 1], { extrapolateRight: "clamp" });
  const x1 = x0 + (x1f - x0) * k;
  const y1 = y0 + (y1f - y0) * k;
  const color = m.color ?? ESTILO.tarjetaCifra;
  const largo = Math.hypot(x1f - x0, y1f - y0) || 1;
  const nx = (-(y1f - y0) / largo) * 16;
  const ny = ((x1f - x0) / largo) * 16;
  const texto = interpolate(v.t, [0.4 * fps, 0.7 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", inset: 0, opacity: v.sale }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth={4} />
        <line x1={x0 - nx} y1={y0 - ny} x2={x0 + nx} y2={y0 + ny} stroke={color} strokeWidth={4} />
        {k >= 1 ? <line x1={x1 - nx} y1={y1 - ny} x2={x1 + nx} y2={y1 + ny} stroke={color} strokeWidth={4} /> : null}
      </svg>
      <div style={{ position: "absolute", left: x1f + 26, top: (y0 + y1f) / 2, transform: "translateY(-50%)", opacity: texto, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 4, height: 54, background: "#9AA4AE" }} />
        <div style={{ fontFamily: SANS, fontWeight: 800, fontSize: 56, color: "#E8EDF2", textShadow: "0 3px 10px rgba(0,0,0,0.6)" }}>{m.texto}</div>
      </div>
    </div>
  );
};

/** Cuatro corchetes que se cierran sobre el punto (de 1,6× a 1× en 0,25 s). */
export const Enfocar: React.FC<{ e: Enfoque; local: number; global: number; actores?: Actor[] }> = ({ e, local, global, actores }) => {
  const { fps, width, height } = useVideoConfig();
  const v = vida(local, fps, e.en, e.fin ?? e.en + 2.5);
  if (!v) return null;
  let p: THREE.Vector3;
  if (Array.isArray(e.ancla)) p = new THREE.Vector3(...e.ancla);
  else {
    const a = actores?.[e.ancla.actor];
    const m = estadoMantis(global);
    p = a ? transformActor(a, m.tAnim, m.dur).pos.add(new THREE.Vector3(...(e.ancla.desfase ?? [0, 0, 0]))) : new THREE.Vector3();
  }
  const [x, y] = aPantalla(global, p, width, height);
  const k = spring({ frame: v.t, fps, config: { damping: 14, stiffness: 240 } });
  const lado = (e.tam ?? 140) * interpolate(k, [0, 1], [1.6, 1]);
  const c = e.color ?? "#7CFF6B";
  const brazo = lado * 0.28;
  const esq = (sx: number, sy: number) => `M ${x + sx * lado / 2} ${y + sy * lado / 2 - sy * brazo} L ${x + sx * lado / 2} ${y + sy * lado / 2} L ${x + sx * lado / 2 - sx * brazo} ${y + sy * lado / 2}`;
  return (
    <svg width={width} height={height} style={{ position: "absolute", inset: 0, opacity: Math.min(k * 1.5, 1) * v.sale }}>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy], i) => (
        <path key={i} d={esq(sx, sy)} fill="none" stroke={c} strokeWidth={5} strokeLinecap="square" />
      ))}
    </svg>
  );
};

/**
 * Lupa: círculo con borde blanco y mango que amplía el vídeo de Blender del plano alrededor de `ancla`.
 * `video` = ruta del vídeo del plano (public/blender/<id>.mp4); sin vídeo, no se dibuja.
 */
export const Lupa: React.FC<{ l: TLupa; local: number; global: number; video: string | null }> = ({ l, local, global, video }) => {
  const { fps, width, height } = useVideoConfig();
  const v = vida(local, fps, l.en, l.fin ?? 99);
  if (!v || !video) return null;
  const [ax, ay] = aPantalla(global, new THREE.Vector3(...l.ancla), width, height);
  const r = (l.radio ?? 0.2) * height;
  const [cx, cy] = l.pos ? [l.pos[0] * width, l.pos[1] * height] : [ax, ay];
  const zoom = l.zoom ?? 3;
  const k = spring({ frame: v.t, fps, config: { damping: 13, stiffness: 170 } });
  const rr = r * k;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: v.sale }}>
      <div style={{ position: "absolute", left: cx - rr, top: cy - rr, width: rr * 2, height: rr * 2, borderRadius: "50%", overflow: "hidden", border: "8px solid #F4F6F8", boxShadow: "0 18px 50px rgba(0,0,0,0.55), inset 0 0 30px rgba(255,255,255,0.25)" }}>
        <div style={{ position: "absolute", width, height, left: rr - ax * zoom, top: rr - ay * zoom, transform: `scale(${zoom})`, transformOrigin: "0 0" }}>
          <OffthreadVideo src={staticFile(video)} muted style={{ width, height }} />
        </div>
      </div>
      <div style={{ position: "absolute", left: cx + rr * 0.68, top: cy + rr * 0.68, width: r * 0.62, height: 30, borderRadius: 15, background: "#2A2F36", transform: "rotate(45deg)", transformOrigin: "0 50%", opacity: k }} />
      {l.texto ? (
        <div style={{ position: "absolute", left: cx + r + 30, top: cy - r, fontFamily: SANS, opacity: k }}>
          <div style={{ color: "#FFF", fontWeight: 800, fontSize: 52 }}>{l.texto}</div>
          {l.sub ? <div style={{ color: "#CFE9F2", fontWeight: 600, fontSize: 30 }}>{l.sub}</div> : null}
        </div>
      ) : null}
    </div>
  );
};
