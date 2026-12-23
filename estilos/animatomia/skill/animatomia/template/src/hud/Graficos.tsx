import React from "react";
import { interpolate, spring, useVideoConfig } from "remotion";
import { CANAL, ESTILO, type Grafico } from "../guion";
import { CONDENSADA, DIN, SANS } from "./fuentes";
import { Escala, Porcentaje } from "./Tarjetas";

/*
 * Infografías 2D del estilo (todas con la tarjeta azul marino + marco cian de las referencias).
 * `t` = fotogramas desde que aparece el gráfico; `dur` = fotogramas que le quedan al plano.
 */

const tarjeta: React.CSSProperties = {
  position: "absolute",
  background: `linear-gradient(160deg, ${ESTILO.tarjetaDe}, ${ESTILO.tarjetaA})`,
  border: "1.5px solid rgba(128, 231, 254, 0.4)",
  borderRadius: 18,
  boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
  fontFamily: SANS,
  color: "#E8F6FA",
  boxSizing: "border-box",
};

const Titulo: React.FC<{ children: React.ReactNode; tam?: number }> = ({ children, tam = 30 }) => (
  <div style={{ color: ESTILO.tarjetaTitulo, fontSize: tam, fontWeight: 800, letterSpacing: "0.06em" }}>{children}</div>
);

// ───────────────────────────── ciclo larva → pupa → adulto
const IconoLarva = () => (
  <svg viewBox="0 0 120 80" width={150} height={100}>
    <path d="M15 55 C 35 15, 60 70, 80 35 S 105 30, 108 22" stroke="#d3242c" strokeWidth={11} fill="none" strokeLinecap="round" />
    <circle cx={108} cy={22} r={7} fill="#4a2b16" />
  </svg>
);
const IconoPupa = () => (
  <svg viewBox="0 0 120 80" width={150} height={100}>
    <path d="M40 20 C 70 5, 95 25, 85 45 C 78 60, 60 58, 52 70 C 45 60, 30 40, 40 20 Z" fill="#7a5a3a" stroke="#c9a57a" strokeWidth={2} />
    <path d="M45 22 L 30 10 M 50 19 L 42 6" stroke="#c9a57a" strokeWidth={2} />
  </svg>
);
const IconoAdulto = () => (
  <svg viewBox="0 0 120 80" width={150} height={100}>
    <ellipse cx={58} cy={42} rx={14} ry={9} fill="#6b6a48" />
    <path d="M45 44 L 12 52" stroke="#6b6a48" strokeWidth={6} strokeLinecap="round" />
    <circle cx={76} cy={40} r={6} fill="#6b6a48" />
    <path d="M80 36 L 96 22 M 81 40 L 98 34" stroke="#a9a47a" strokeWidth={3} />
    <ellipse cx={46} cy={28} rx={26} ry={7} fill="rgba(220,240,255,0.55)" transform="rotate(-12 46 28)" />
    {[0, 1, 2].map((i) => (
      <path key={i} d={`M${52 + i * 7} 48 L ${44 + i * 9} 70`} stroke="#4d4b33" strokeWidth={2} />
    ))}
  </svg>
);

/** Icono genérico de un paso del ciclo (número dentro de un anillo), para animales sin iconos propios. */
const iconoPaso = (n: number): React.FC => () => (
  <svg viewBox="0 0 120 80" width={150} height={100}>
    <circle cx={60} cy={40} r={30} fill="rgba(128,231,254,0.10)" stroke={ESTILO.tarjetaCifra} strokeWidth={4} />
    <text x={60} y={53} textAnchor="middle" fontFamily={DIN} fontWeight={800} fontSize={36} fill={ESTILO.tarjetaCifra}>{n}</text>
  </svg>
);

const ICONOS_CICLO: Record<string, React.FC> = { LARVA: IconoLarva, PUPA: IconoPupa, ADULTO: IconoAdulto };

const Ciclo: React.FC<{ t: number; pasos?: string[]; titulo?: string }> = ({ t, pasos, titulo }) => {
  const { fps, width } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  // sin `pasos`, los del ejemplo de la mantis (quironómido); con `pasos`, los de este vídeo
  const paneles: [string, React.FC][] = pasos?.length
    ? pasos.map((p, i) => [p.toUpperCase(), ICONOS_CICLO[p.toUpperCase()] ?? iconoPaso(i + 1)])
    : [
        ["LARVA", IconoLarva],
        ["PUPA", IconoPupa],
        ["ADULTO", IconoAdulto],
      ];
  return (
    <div style={{ ...tarjeta, left: (width - Math.min(1180, width - 60)) / 2, top: 60 + interpolate(s, [0, 1], [-60, 0]), width: Math.min(1180, width - 60), padding: "26px 40px", opacity: s }}>
      <Titulo>{titulo ?? (pasos?.length ? "EL CICLO" : "CICLO DEL QUIRONÓMIDO · EL PASAJERO VIAJA DENTRO")}</Titulo>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
        {paneles.map(([nombre, Icono], i) => {
          const a = spring({ frame: t - Math.round((0.25 + i * 0.45) * fps), fps, config: { damping: 14, stiffness: 160 } });
          return (
            <React.Fragment key={nombre}>
              {i > 0 ? <div style={{ fontSize: 60, color: ESTILO.tarjetaCifra, opacity: a, fontWeight: 800 }}>→</div> : null}
              <div style={{ textAlign: "center", opacity: a, transform: `scale(${interpolate(a, [0, 1], [0.8, 1])})` }}>
                <div style={{ background: "rgba(128,231,254,0.06)", borderRadius: 14, padding: "8px 24px", position: "relative" }}>
                  <Icono />
                  <div style={{ position: "absolute", right: 22, top: 14, width: 14, height: 14, borderRadius: 7, background: ESTILO.tarjetaCifra, boxShadow: `0 0 14px ${ESTILO.tarjetaCifra}` }} />
                </div>
                <div style={{ fontFamily: DIN, fontWeight: 800, fontSize: 34, marginTop: 6 }}>{nombre}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ───────────────────────────── luz polarizada
const Flecha: React.FC<{ x: number; y: number; ang: number; largo: number; color: string }> = ({ x, y, ang, largo, color }) => (
  <g transform={`translate(${x} ${y}) rotate(${ang})`}>
    <line x1={-largo / 2} y1={0} x2={largo / 2} y2={0} stroke={color} strokeWidth={6} strokeLinecap="round" />
    <path d={`M ${largo / 2} 0 l -16 -10 v 20 z`} fill={color} />
    <path d={`M ${-largo / 2} 0 l 16 -10 v 20 z`} fill={color} />
  </g>
);

const Polarizada: React.FC<{ t: number }> = ({ t }) => {
  const { fps, width, height } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 120 } });
  const derecha = spring({ frame: t - Math.round(1.6 * fps), fps, config: { damping: 16, stiffness: 120 } });
  const giro = (t / fps) * 40;
  const vib = Math.sin((t / fps) * 2 * Math.PI * 1.2);
  return (
    <div style={{ ...tarjeta, left: 70, top: 70, width: width - 140, height: height - 140, padding: "40px 60px", opacity: s * 0.97 }}>
      <Titulo tam={40}>¿POR QUÉ TE ATRAE EL AGUA?</Titulo>
      <svg width={width - 260} height={height - 360} style={{ marginTop: 20 }}>
        {/* izquierda: luz del cielo, vibra en todas direcciones */}
        <g transform="translate(400 330)">
          <circle r={70} fill="#FFC548" opacity={0.9} />
          {[0, 30, 60, 90, 120, 150].map((a) => (
            <Flecha key={a} x={0} y={0} ang={a + giro} largo={300} color="rgba(255,255,255,0.85)" />
          ))}
        </g>
        <text x={400} y={620} textAnchor="middle" fill="#E8F6FA" fontFamily={DIN} fontWeight={800} fontSize={44}>
          LUZ DEL CIELO
        </text>
        <text x={400} y={668} textAnchor="middle" fill="#9FC3CF" fontFamily={SANS} fontWeight={600} fontSize={30}>
          vibra en todas direcciones
        </text>
        {/* derecha: reflejo del agua, vibra en horizontal */}
        <g opacity={derecha} transform={`translate(1240 330)`}>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M -260 ${110 + i * 30} q 65 -22 130 0 t 130 0 t 130 0 t 130 0`} stroke="#4FE3FF" strokeWidth={6} fill="none" opacity={0.7 - i * 0.18} />
          ))}
          {[-90, 0, 90].map((y, i) => (
            <Flecha key={i} x={vib * 26} y={y - 40} ang={0} largo={330} color={ESTILO.tarjetaCifra} />
          ))}
        </g>
        <text x={1240} y={620} textAnchor="middle" fill="#E8F6FA" fontFamily={DIN} fontWeight={800} fontSize={44} opacity={derecha}>
          REFLEJO DEL AGUA
        </text>
        <text x={1240} y={668} textAnchor="middle" fill="#9FC3CF" fontFamily={SANS} fontWeight={600} fontSize={30} opacity={derecha}>
          vibra en horizontal: luz polarizada
        </text>
      </svg>
    </div>
  );
};

// ───────────────────────────── energía
const Energia: React.FC<{ t: number; dur: number }> = ({ t, dur }) => {
  const { fps, width, height } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  const nivel = interpolate(t, [0.4 * fps, Math.max(dur - 0.5 * fps, 0.5 * fps)], [1, 0.22], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const color = nivel > 0.6 ? "#7CDB5A" : nivel > 0.35 ? ESTILO.tarjetaCifra : "#FF484F";
  return (
    <div style={{ ...tarjeta, left: width - Math.min(620, width - 120) - (width < height ? 60 : 80) + interpolate(s, [0, 1], [200, 0]), top: width < height ? 300 : 90, width: Math.min(620, width - 120), padding: "28px 36px", opacity: s }}>
      <Titulo>TU ENERGÍA</Titulo>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 14 }}>
        <div style={{ flex: 1, height: 34, borderRadius: 17, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div style={{ width: `${nivel * 100}%`, height: "100%", borderRadius: 17, background: color, boxShadow: `0 0 18px ${color}` }} />
        </div>
        <div style={{ fontFamily: CONDENSADA, fontSize: 64, fontWeight: 800, color, width: 130, textAlign: "right" }}>{Math.round(nivel * 100)}%</div>
      </div>
      <div style={{ marginTop: 10, fontSize: 26, fontWeight: 600, color: "#9FC3CF" }}>el gusano se queda con el resto</div>
    </div>
  );
};

// ───────────────────────────── contador de semanas
const Semanas: React.FC<{ t: number; dur: number; hasta: number }> = ({ t, dur, hasta }) => {
  const { fps } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  const n = Math.max(1, Math.round(interpolate(t, [0.3 * fps, Math.max(dur - fps, fps)], [1, hasta], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  return (
    <div style={{ ...tarjeta, left: 80, top: 90, padding: "20px 34px", opacity: s }}>
      <Titulo tam={26}>DENTRO DE TI</Titulo>
      <div style={{ fontFamily: CONDENSADA, fontWeight: 800, fontSize: 88, color: ESTILO.tarjetaCifra, lineHeight: 1 }}>SEMANA {n}</div>
    </div>
  );
};

// ───────────────────────────── fuente
const Fuente: React.FC<{ t: number; texto: string }> = ({ t, texto }) => {
  const { fps } = useVideoConfig();
  const s = spring({ frame: t, fps, config: { damping: 18, stiffness: 140 } });
  return (
    <div style={{ position: "absolute", left: 70, right: 70, bottom: 70, flexWrap: "wrap", opacity: s, transform: `translateY(${interpolate(s, [0, 1], [30, 0])}px)`, fontFamily: SANS, display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ background: ESTILO.acento, color: "#04161d", fontWeight: 800, fontSize: 26, padding: "8px 16px", borderRadius: 8, letterSpacing: "0.08em" }}>FUENTE</div>
      <div style={{ background: "rgba(3,14,20,0.82)", color: "#E8F6FA", fontWeight: 600, fontSize: 30, padding: "8px 18px", borderRadius: 8 }}>{texto}</div>
    </div>
  );
};

// ───────────────────────────── cierre
const Cierre: React.FC<{ t: number; pregunta: string }> = ({ t, pregunta }) => {
  const { fps, width, height } = useVideoConfig();
  const logo = spring({ frame: t, fps, config: { damping: 12, stiffness: 120 } });
  const preg = spring({ frame: t - Math.round(0.8 * fps), fps, config: { damping: 16, stiffness: 140 } });
  const boton = spring({ frame: t - Math.round(1.6 * fps), fps, config: { damping: 10, stiffness: 160 } });
  const clic = t - Math.round(2.6 * fps);
  const pulso = clic > 0 && clic < 8 ? 0.92 : 1;
  const suscrito = clic >= 4;
  return (
    <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 60% at 50% 45%, rgba(0,12,20,0.35), rgba(0,8,14,0.85))" }}>
      <div
        style={{
          position: "absolute",
          top: height > width ? 520 : 240,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: DIN,
          fontWeight: 800,
          fontSize: Math.min(170, Math.round((width - 80) / (CANAL.length * 0.62))),
          letterSpacing: "0.04em",
          color: "#FFFFFF",
          textShadow: `0 0 30px ${ESTILO.acento}, 0 0 90px rgba(79,227,255,0.35)`,
          transform: `scale(${interpolate(logo, [0, 1], [1.25, 1])})`,
          opacity: logo,
        }}
      >
        {CANAL}
      </div>
      <div style={{ position: "absolute", top: height > width ? 760 : 470, left: 40, right: 40, textAlign: "center", fontFamily: SANS, fontWeight: 700, fontSize: 54, color: ESTILO.tarjetaCifra, opacity: preg }}>{pregunta}</div>
      <div style={{ position: "absolute", top: height > width ? 960 : 560, left: 0, right: 0, textAlign: "center", fontFamily: SANS, fontWeight: 600, fontSize: 36, color: "#CFE9F2", opacity: preg }}>Déjalo en los comentarios</div>
      <div
        style={{
          position: "absolute",
          left: width / 2 - 230,
          top: height - 330,
          width: 460,
          height: 110,
          borderRadius: 16,
          background: suscrito ? "#3a4148" : "#E2231A",
          color: "#FFFFFF",
          fontFamily: DIN,
          fontWeight: 800,
          fontSize: 52,
          letterSpacing: "0.06em",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: boton,
          transform: `scale(${interpolate(boton, [0, 1], [0.6, 1]) * pulso})`,
          boxShadow: "0 16px 40px rgba(0,0,0,0.5)",
        }}
      >
        {suscrito ? "SUSCRITO ✓" : "SUSCRÍBETE"}
      </div>
    </div>
  );
};

export const GraficoBeat: React.FC<{ g: Grafico; t: number; dur: number }> = ({ g, t, dur }) => {
  if (t < 0) return null;
  switch (g.tipo) {
    case "ciclo":
      return <Ciclo t={t} pasos={g.pasos} titulo={g.titulo} />;
    case "polarizada":
      return <Polarizada t={t} />;
    case "energia":
      return <Energia t={t} dur={dur} />;
    case "semanas":
      return <Semanas t={t} dur={dur} hasta={g.hasta} />;
    case "fuente":
      return <Fuente t={t} texto={g.texto} />;
    case "cierre":
      return <Cierre t={t} pregunta={g.pregunta} />;
    case "escala":
      return <Escala t={t} {...g} />;
    case "porcentaje":
      return <Porcentaje t={t} titulo={g.titulo} filas={g.filas} nota={g.nota} />;
  }
};
