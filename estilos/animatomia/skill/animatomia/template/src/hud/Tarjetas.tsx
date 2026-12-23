// Tarjetas de la referencia que comparan tamaños y cuentan porcentajes (ilustración plana sobre panel oscuro).
import React from "react";
import { Img, interpolate, spring, staticFile, useVideoConfig } from "remotion";
import { ESTILO } from "../guion";
import { CONDENSADA, SANS } from "./fuentes";

const panel: React.CSSProperties = {
  position: "absolute",
  background: "#0C0F14",
  border: "2px solid #354353",
  borderRadius: 24,
  boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
  fontFamily: SANS,
  color: "#E8F6FA",
  boxSizing: "border-box",
};
const tituloCian: React.CSSProperties = { color: ESTILO.tarjetaTitulo, fontWeight: 800, letterSpacing: "0.15em", textAlign: "center" };

/** Ilustraciones planas (estilo de las tarjetas de la referencia). Clave = nombre en el guion. */
export const ILUSTRACIONES: Record<string, (tam: number) => React.ReactElement> = {
  caracol: (t) => (
    <svg viewBox="0 0 200 120" width={t} height={t * 0.6}>
      <path d="M18 104 C 60 98, 150 100, 186 92 C 178 104, 120 112, 24 112 Z" fill="#C79A5B" />
      <path d="M150 96 C 158 70, 164 52, 168 36 M 160 96 C 172 74, 182 58, 192 44" stroke="#C79A5B" strokeWidth={6} strokeLinecap="round" fill="none" />
      <circle cx={168} cy={34} r={5} fill="#5A3B1E" />
      <circle cx={192} cy={42} r={5} fill="#5A3B1E" />
      <ellipse cx={84} cy={66} rx={58} ry={40} fill="#B8742C" />
      <path d="M84 66 m -40 0 a 40 34 0 1 0 80 0 a 28 24 0 1 0 -56 0 a 18 15 0 1 0 36 0" stroke="#7A4515" strokeWidth={5} fill="none" />
      <ellipse cx={66} cy={44} rx={16} ry={8} fill="rgba(255,255,255,0.35)" />
    </svg>
  ),
  hormiga: (t) => (
    <svg viewBox="0 0 200 120" width={t} height={t * 0.6}>
      <ellipse cx={50} cy={70} rx={34} ry={22} fill="#4A2A1A" />
      <ellipse cx={104} cy={66} rx={18} ry={13} fill="#5A3322" />
      <circle cx={146} cy={58} r={20} fill="#4A2A1A" />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M${92 + i * 12} 72 L ${70 + i * 30} 108`} stroke="#3A2016" strokeWidth={5} strokeLinecap="round" />
      ))}
      <path d="M156 44 C 170 20, 186 18, 194 24" stroke="#3A2016" strokeWidth={4} fill="none" />
    </svg>
  ),
  pajaro: (t) => (
    <svg viewBox="0 0 200 120" width={t} height={t * 0.6}>
      <ellipse cx={92} cy={66} rx={50} ry={34} fill="#E6C43A" />
      <circle cx={142} cy={44} r={22} fill="#1E2328" />
      <path d="M160 44 L 186 48 L 160 54 Z" fill="#2C2C2C" />
      <ellipse cx={142} cy={50} rx={11} ry={8} fill="#F4F4F4" />
      <path d="M46 60 L 8 52 L 40 76 Z" fill="#5B7B8F" />
      <path d="M70 56 C 90 40, 120 44, 128 60 C 110 70, 86 70, 70 56 Z" fill="#6E8FA3" />
    </svg>
  ),
  gusano: (t) => (
    <svg viewBox="0 0 200 120" width={t} height={t * 0.6}>
      <path d="M14 80 C 50 30, 90 110, 130 60 S 180 40, 190 50" stroke="#E3CB93" strokeWidth={16} fill="none" strokeLinecap="round" />
    </svg>
  ),
};

/** Dedo con uña, de perfil (referencia de tamaño de la tarjeta «A LA MISMA ESCALA»). */
const Dedo: React.FC<{ ancho: number }> = ({ ancho }) => (
  <svg viewBox="0 0 300 200" width={ancho} height={ancho * 0.66}>
    <path d="M0 200 L 0 120 C 40 96, 150 70, 226 72 C 270 74, 292 96, 290 122 C 288 150, 262 164, 226 166 C 170 170, 90 176, 40 200 Z" fill="#F2B48C" stroke="#C98663" strokeWidth={4} />
    <path d="M186 84 C 214 76, 262 80, 270 104 C 274 122, 250 130, 222 128 C 196 126, 180 112, 186 84 Z" fill="#F7C9CF" stroke="#D99AA2" strokeWidth={3} />
    <path d="M60 150 C 90 140, 120 134, 150 132 M 70 166 C 100 156, 130 150, 160 148" stroke="#D99472" strokeWidth={4} fill="none" strokeLinecap="round" />
  </svg>
);
const Moneda: React.FC<{ ancho: number }> = ({ ancho }) => (
  <svg viewBox="0 0 200 200" width={ancho} height={ancho}>
    <circle cx={100} cy={100} r={92} fill="#C9A13A" stroke="#8C6B1E" strokeWidth={8} />
    <circle cx={100} cy={100} r={64} fill="#D9D9D9" stroke="#9A9A9A" strokeWidth={5} />
    <text x={100} y={122} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={64} fill="#6B6B6B">1</text>
  </svg>
);
const Arroz: React.FC<{ ancho: number }> = ({ ancho }) => (
  <svg viewBox="0 0 200 100" width={ancho} height={ancho / 2}>
    <ellipse cx={100} cy={50} rx={90} ry={30} fill="#F3EEDB" stroke="#CFC6A4" strokeWidth={4} />
  </svg>
);
const Pelo: React.FC<{ ancho: number }> = ({ ancho }) => (
  <svg viewBox="0 0 200 40" width={ancho} height={ancho / 5}>
    <path d="M0 20 C 60 12, 140 28, 200 18" stroke="#3B2A20" strokeWidth={10} fill="none" />
  </svg>
);
const REFERENCIAS = { dedo: Dedo, moneda: Moneda, arroz: Arroz, pelo: Pelo };

/** Cota horizontal con su texto encima (tu uña / su concha). */
const Cota: React.FC<{ ancho: number; texto: string; color: string; k: number }> = ({ ancho, texto, color, k }) => (
  <div style={{ width: ancho, opacity: k }}>
    <div style={{ textAlign: "center", color, fontWeight: 800, fontSize: 30, letterSpacing: "0.04em", marginBottom: 8 }}>{texto}</div>
    <div style={{ position: "relative", height: 16 }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 7, height: 3, background: color }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 3, height: 16, background: color }} />
      <div style={{ position: "absolute", right: 0, top: 0, width: 3, height: 16, background: color }} />
    </div>
  </div>
);

function Ilustracion({ nombre, tam }: { nombre: string; tam: number }) {
  if (ILUSTRACIONES[nombre]) return ILUSTRACIONES[nombre](tam);
  // si no hay ilustración, una imagen de public/ (p. ej. ilustraciones/caracol.png, un fotograma de Blender sin fondo)
  return <Img src={staticFile(nombre)} style={{ width: tam, height: "auto" }} />;
}

/** «A LA MISMA ESCALA»: la referencia cotidiana a la izquierda y el animal dibujado a su tamaño relativo. */
export const Escala: React.FC<{ t: number; titulo?: string; referencia: keyof typeof REFERENCIAS; refTexto: string; animal: string; animalTexto: string; cifra: string; proporcion?: number }> = (g) => {
  const { fps, width, height } = useVideoConfig();
  const s = spring({ frame: g.t, fps, config: { damping: 16, stiffness: 140 } });
  const k1 = interpolate(g.t, [0.4 * fps, 0.7 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const k2 = interpolate(g.t, [0.8 * fps, 1.1 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const w = Math.min(width * 0.62, 1200);
  const Ref = REFERENCIAS[g.referencia];
  const anchoRef = g.referencia === "dedo" ? w * 0.42 : w * 0.24;
  const anchoAnimal = (g.referencia === "dedo" ? anchoRef * 0.32 : anchoRef) * (g.proporcion ?? 1) * 1.15;
  return (
    <div style={{ ...panel, left: (width - w) / 2, top: height * 0.16, width: w, height: height * 0.66, opacity: s, transform: `scale(${interpolate(s, [0, 1], [0.94, 1])})`, padding: "40px 50px", overflow: "hidden" }}>
      <div style={{ ...tituloCian, fontSize: 30 }}>{g.titulo ?? "A LA MISMA ESCALA"}</div>
      <div style={{ position: "absolute", left: 0, bottom: 0, transform: `translateX(${interpolate(s, [0, 1], [-80, 0])}px)` }}>
        <Ref ancho={anchoRef} />
      </div>
      <div style={{ position: "absolute", left: anchoRef * 0.58, top: height * 0.16 }}>
        <Cota ancho={anchoRef * 0.3} texto={g.refTexto} color="#6EC6FF" k={k1} />
      </div>
      <div style={{ position: "absolute", left: anchoRef + 40, bottom: height * 0.2, opacity: k2, transform: `scale(${interpolate(k2, [0, 1], [0.7, 1])})`, transformOrigin: "50% 100%" }}>
        <div style={{ position: "absolute", bottom: "100%", left: 0, marginBottom: 14 }}>
          <Cota ancho={anchoAnimal} texto={g.animalTexto} color={ESTILO.tarjetaCifra} k={k2} />
        </div>
        <Ilustracion nombre={g.animal} tam={anchoAnimal} />
        <div style={{ color: ESTILO.tarjetaCifra, fontWeight: 800, fontSize: 40, marginTop: 14, whiteSpace: "nowrap" }}>{g.cifra}</div>
      </div>
    </div>
  );
};

/** Pictogramas que se encienden uno a uno (borde amarillo) hasta el valor de cada fila, con contador. */
export const Porcentaje: React.FC<{ t: number; titulo: string; filas: { etiqueta: string; de: number; total?: number; icono?: string; cifra?: string }[]; nota?: string }> = ({ t, titulo, filas, nota }) => {
  const { fps, width, height } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  const w = Math.min(width * 0.7, 1340);
  const celda = Math.min((w - 300) / 10, 96);
  return (
    <>
      <div style={{ ...panel, left: (width - w) / 2, top: height * 0.14, width: w, padding: "44px 56px", opacity: s, transform: `scale(${interpolate(s, [0, 1], [0.94, 1])})` }}>
        <div style={{ ...tituloCian, fontSize: 32, marginBottom: 30 }}>{titulo}</div>
        {filas.map((f, fi) => {
          const total = f.total ?? 10;
          // cada fila empieza 0,4 s después de la anterior; un pictograma cada 0,12 s
          const encendidos = Math.max(0, Math.min(f.de, Math.floor((t - (0.5 + fi * 0.4) * fps) / (0.12 * fps))));
          const pct = f.cifra ?? `${Math.round((f.de / total) * 100)} %`;
          const pctNum = Number(pct.replace(/[^\d]/g, "")) || 0;
          const contador = Math.round(pctNum * (encendidos / Math.max(f.de, 1)));
          return (
            <div key={fi} style={{ marginBottom: 26 }}>
              <div style={{ color: "#FFC54B", fontWeight: 800, fontSize: 24, letterSpacing: "0.06em", marginBottom: 10 }}>{f.etiqueta}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {Array.from({ length: total }, (_, i) => (
                  <div key={i} style={{ width: celda, height: celda * 0.8, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: i < encendidos ? "rgba(255,197,72,0.16)" : "rgba(255,255,255,0.04)", border: `3px solid ${i < encendidos ? "#FFC548" : "rgba(255,255,255,0.12)"}`, opacity: i < encendidos ? 1 : 0.45 }}>
                    {ILUSTRACIONES[f.icono ?? "caracol"]?.(celda * 0.78)}
                  </div>
                ))}
                <div style={{ marginLeft: 20, fontFamily: CONDENSADA, fontWeight: 800, fontSize: 72, color: "#FFC548", minWidth: 160 }}>{f.de > 0 ? `${contador} %` : ""}</div>
              </div>
            </div>
          );
        })}
      </div>
      {nota ? (
        <div style={{ position: "absolute", left: 40, bottom: 40, display: "flex", alignItems: "center", gap: 12, padding: "8px 16px", background: "#121923", borderRadius: 6, opacity: s, fontFamily: SANS }}>
          <div style={{ width: 5, height: 26, background: "#F4843C" }} />
          <div style={{ color: "#FFF", fontSize: 22 }}>{nota}</div>
        </div>
      ) : null}
    </>
  );
};
