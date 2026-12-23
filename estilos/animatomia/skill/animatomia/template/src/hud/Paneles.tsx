import React, { useEffect, useState } from "react";
import { continueRender, delayRender, interpolate, OffthreadVideo, spring, staticFile, useVideoConfig } from "remotion";
import { ESTILO } from "../guion";
import { CONDENSADA, DIN, SANS } from "./fuentes";

/** Rótulo grande («¿POR QUÉ?»): texto suelto blanco y dorado con brillo, sin caja (como en la referencia). */
export const Rotulo: React.FC<{ texto: string; t: number }> = ({ texto, t }) => {
  const { fps, width, height } = useVideoConfig();
  // en vertical (Short) la letra se ajusta al ancho y el rótulo baja un poco
  const vertical = height > width;
  const tam = Math.min(170, Math.round((width - 80) / Math.max(texto.length * 0.56, 1)));
  if (t < 0) return null;
  const s = spring({ frame: t, fps, config: { damping: 11, stiffness: 200 } });
  const brillo = `0 0 18px rgba(255, 197, 72, 0.55), 0 0 60px rgba(255, 197, 72, 0.25), 0 6px 18px rgba(0,0,0,0.6)`;
  const partes = texto.split(/([¿?])/).filter(Boolean);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: vertical ? 260 : 150,
        textAlign: "center",
        fontFamily: DIN,
        fontWeight: 800,
        fontSize: tam,
        letterSpacing: "0.01em",
        color: "#FFFFFF",
        textShadow: brillo,
        transform: `scale(${interpolate(s, [0, 1], [1.3, 1])})`,
        opacity: Math.min(s * 1.4, 1),
      }}
    >
      {partes.map((p, i) => (
        <span key={i} style={{ color: /[¿?]/.test(p) ? ESTILO.tarjetaCifra : "#FFFFFF" }}>
          {p}
        </span>
      ))}
    </div>
  );
};

/** Tarjeta de dato: título cian, cifra amarilla y barras de escala (mantis 1× frente a gusano 3×).
 *  `pantalla`: ocupa casi toda la imagen (como las tarjetas de dato de la referencia). */
export const Tarjeta: React.FC<{ titulo: string; cifra: string; detalle: string; t: number; pantalla?: boolean; barras?: [string, number, string][] }> = ({ titulo, cifra, detalle, t, pantalla, barras }) => {
  const { fps, width, height } = useVideoConfig();
  if (t < 0) return null;
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  const barra = spring({ frame: t - Math.round(0.5 * fps), fps, config: { damping: 20, stiffness: 60 } });
  const k = pantalla ? 2 : 1;
  // la cifra cuenta hacia arriba al ritmo de la barra (×1 → ×3)
  const m = cifra.match(/^(\D*)(\d+)(\D*)$/);
  const cifraAnimada = m && Number(m[2]) > 0 ? `${m[1]}${Math.max(1, Math.round(Number(m[2]) * Math.max(barra, 1 / Number(m[2]))))}${m[3]}` : cifra;
  const w = pantalla ? width - 120 : Math.min(620, width - 120);
  // barras por defecto: mantis 1× frente a gusano 3×; cada barra crece con la animación hasta su fracción
  const filas: [string, number, string][] = (barras ?? [
    ["MANTIS", 1 / 3, "#9BD46A"],
    ["GUSANO", 1, ESTILO.gusano],
  ]).map(([n, f, c]) => [n, f * Math.max(barra, 0), c] as [string, number, string]);
  const caja: React.CSSProperties = pantalla
    ? {
        left: 60,
        top: 60,
        height: height - 120,
        transform: `scale(${interpolate(s, [0, 1], [0.94, 1])})`,
        backgroundImage: `linear-gradient(rgba(128,231,254,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(128,231,254,0.06) 1px, transparent 1px), linear-gradient(160deg, ${ESTILO.tarjetaDe}, ${ESTILO.tarjetaA})`,
        backgroundSize: "60px 60px, 60px 60px, 100% 100%",
      }
    : { left: width - w - (width < height ? 60 : 90) + interpolate(s, [0, 1], [260, 0]), top: width < height ? 330 : 250 };
  return (
    <div
      style={{
        position: "absolute",
        width: w,
        opacity: s,
        padding: pantalla ? "70px 90px" : "36px 40px",
        borderRadius: 18 * k,
        background: `linear-gradient(160deg, ${ESTILO.tarjetaDe}, ${ESTILO.tarjetaA})`,
        ...caja,
        border: "1.5px solid rgba(128, 231, 254, 0.35)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
        fontFamily: SANS,
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <div style={{ color: ESTILO.tarjetaTitulo, fontSize: 30 * k, fontWeight: 800, letterSpacing: "0.06em" }}>{titulo}</div>
      <div style={{ color: ESTILO.tarjetaCifra, fontSize: 150 * k, fontWeight: 800, lineHeight: 1.05, fontFamily: CONDENSADA }}>{cifraAnimada}</div>
      <div style={{ color: "#E8F6FA", fontSize: 28 * k, fontWeight: 600, marginBottom: filas.length ? 26 * k : 0 }}>{detalle}</div>
      {filas.map(([nombre, p, color]) => (
        <div key={nombre} style={{ display: "flex", alignItems: "center", gap: 16 * k, marginTop: 12 * k }}>
          <div style={{ width: 120 * k, color: "#9FC3CF", fontSize: 22 * k, fontWeight: 800, letterSpacing: "0.05em" }}>{nombre}</div>
          <div style={{ flex: 1, height: 18 * k, borderRadius: 9 * k, background: "rgba(255,255,255,0.08)" }}>
            <div style={{ width: `${Math.max(p, 0) * 100}%`, height: "100%", borderRadius: 9 * k, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
};

function useExiste(ruta: string): boolean | null {
  const [existe, setExiste] = useState<boolean | null>(null);
  const [handle] = useState(() => delayRender(`Comprobando ${ruta}`));
  useEffect(() => {
    fetch(staticFile(ruta), { method: "HEAD" })
      .then((r) => setExiste(r.ok))
      .catch(() => setExiste(false))
      .finally(() => continueRender(handle));
  }, [ruta, handle]);
  return existe;
}

/** Ventana «● IMAGEN REAL»: abajo a la derecha, 32 % del ancho. Sin clip: marcador de posición. */
export const ImagenReal: React.FC<{ archivo: string; t: number; zoom?: number; credito?: string; pantalla?: "ventana" | "completa"; resta?: number }> = ({ archivo, t, zoom = 1, credito, pantalla = "ventana", resta }) => {
  const { fps, width, height } = useVideoConfig();
  const existe = useExiste(`real/${archivo}`);
  if (t < 0) return null;
  // `resta` = fotogramas hasta `fin` (si lo hay): sale con un fundido de 0,2 s
  if (resta !== undefined && resta <= -Math.round(0.2 * fps)) return null;
  const sale = resta === undefined ? 1 : interpolate(resta, [-Math.round(0.2 * fps), 0], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const s = spring({ frame: t, fps, config: { damping: 15, stiffness: 160 } });
  const completa = pantalla === "completa";
  // a pantalla completa (como la referencia): entra con un fundido corto; en ventana, sube desde abajo
  const w = completa ? width : Math.round(width * (height > width ? 0.62 : 0.4));
  const h = completa ? height : Math.round((w * 9) / 16);
  const fundido = completa ? interpolate(t, [0, Math.round(0.2 * fps)], [0, 1], { extrapolateRight: "clamp" }) : s;
  return (
    <div
      style={{
        position: "absolute",
        left: completa ? 0 : width - w - 56,
        top: completa ? 0 : height - h - 64,
        width: w,
        height: h,
        borderRadius: completa ? 0 : 12,
        overflow: "hidden",
        border: completa ? "none" : "6px solid #0C1217",
        boxShadow: completa ? "none" : "0 18px 50px rgba(0,0,0,0.55)",
        transform: completa ? "none" : `translateY(${interpolate(s, [0, 1], [40, 0])}px) scale(${interpolate(s, [0, 1], [0.96, 1])})`,
        opacity: fundido * sale,
        background: "#0A1720",
      }}
    >
      {existe ? (
        <OffthreadVideo src={staticFile(`real/${archivo}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }} />
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: 30,
            color: "rgba(255,255,255,0.55)",
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: 24,
            background: "repeating-linear-gradient(135deg, #0C1C26 0 22px, #10242F 22px 44px)",
          }}
        >
          Aquí va un clip real con licencia libre
          <br />
          (public/real/{archivo})
        </div>
      )}
      <div style={{ position: "absolute", left: completa ? 40 : 16, top: completa ? 34 : 14, display: "flex", alignItems: "center", gap: 10, padding: "6px 14px", borderRadius: 6, background: "#14191C", opacity: interpolate(t, [Math.round(0.2 * fps), Math.round(0.45 * fps)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
        <div style={{ width: 16, height: 16, borderRadius: 8, background: ESTILO.imagenRealPunto }} />
        <div style={{ color: "#fff", fontFamily: DIN, fontWeight: 800, fontSize: 30, letterSpacing: "0.05em" }}>IMAGEN REAL</div>
      </div>
      {credito ? (
        <div style={{ position: "absolute", right: completa ? 30 : 10, bottom: completa ? 20 : 8, color: "rgba(255,255,255,0.75)", fontFamily: SANS, fontSize: completa ? 20 : 15, textShadow: "0 1px 3px #000" }}>{credito}</div>
      ) : null}
    </div>
  );
};
