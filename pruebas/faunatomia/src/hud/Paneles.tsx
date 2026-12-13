import React, { useEffect, useState } from "react";
import { continueRender, delayRender, interpolate, OffthreadVideo, spring, staticFile, useVideoConfig } from "remotion";
import { ESTILO } from "../guion";
import { Corchetes } from "./Etiqueta";
import { CONDENSADA, SANS } from "./fuentes";

/** Rótulo grande («¿POR QUÉ?»). */
export const Rotulo: React.FC<{ texto: string; t: number }> = ({ texto, t }) => {
  const { fps, width } = useVideoConfig();
  if (t < 0) return null;
  const s = spring({ frame: t, fps, config: { damping: 11, stiffness: 200 } });
  const tam = 150;
  const w = texto.length * tam * 0.52 + 120;
  const h = tam + 70;
  return (
    <div style={{ position: "absolute", left: (width - w) / 2, top: 120, width: w, height: h, transform: `scale(${interpolate(s, [0, 1], [1.25, 1])})`, opacity: Math.min(s * 1.4, 1) }}>
      <div style={{ position: "absolute", inset: 0, background: "rgba(3, 14, 20, 0.5)" }} />
      <Corchetes w={w} h={h} color={ESTILO.tarjetaCifra} lado={34} grosor={7} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: CONDENSADA, fontWeight: 800, fontSize: tam, color: "#FFFFFF", letterSpacing: "0.02em" }}>
        {texto}
      </div>
    </div>
  );
};

/** Tarjeta de dato: título cian, cifra amarilla y una barra de escala (mantis 1× frente a gusano 3×). */
export const Tarjeta: React.FC<{ titulo: string; cifra: string; detalle: string; t: number }> = ({ titulo, cifra, detalle, t }) => {
  const { fps, width } = useVideoConfig();
  if (t < 0) return null;
  const s = spring({ frame: t, fps, config: { damping: 16, stiffness: 140 } });
  const barra = spring({ frame: t - Math.round(0.5 * fps), fps, config: { damping: 20, stiffness: 60 } });
  const w = 620;
  const filas: [string, number, string][] = [
    ["MANTIS", 1 / 3, "#9BD46A"],
    ["GUSANO", barra, ESTILO.gusano],
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: width - w - 90 + interpolate(s, [0, 1], [260, 0]),
        top: 250,
        width: w,
        opacity: s,
        padding: "36px 40px",
        borderRadius: 18,
        background: `linear-gradient(160deg, ${ESTILO.tarjetaDe}, ${ESTILO.tarjetaA})`,
        border: "1.5px solid rgba(128, 231, 254, 0.35)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
        fontFamily: SANS,
      }}
    >
      <div style={{ color: ESTILO.tarjetaTitulo, fontSize: 30, fontWeight: 800, letterSpacing: "0.06em" }}>{titulo}</div>
      <div style={{ color: ESTILO.tarjetaCifra, fontSize: 150, fontWeight: 800, lineHeight: 1.05, fontFamily: CONDENSADA }}>{cifra}</div>
      <div style={{ color: "#E8F6FA", fontSize: 28, fontWeight: 600, marginBottom: 26 }}>{detalle}</div>
      {filas.map(([nombre, p, color]) => (
        <div key={nombre} style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 12 }}>
          <div style={{ width: 120, color: "#9FC3CF", fontSize: 22, fontWeight: 800, letterSpacing: "0.05em" }}>{nombre}</div>
          <div style={{ flex: 1, height: 18, borderRadius: 9, background: "rgba(255,255,255,0.08)" }}>
            <div style={{ width: `${Math.max(p, 0) * 100}%`, height: "100%", borderRadius: 9, background: color }} />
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
export const ImagenReal: React.FC<{ archivo: string; t: number }> = ({ archivo, t }) => {
  const { fps, width, height } = useVideoConfig();
  const existe = useExiste(`real/${archivo}`);
  if (t < 0) return null;
  const s = spring({ frame: t, fps, config: { damping: 15, stiffness: 160 } });
  const w = Math.round(width * 0.32);
  const h = Math.round((w * 9) / 16);
  return (
    <div
      style={{
        position: "absolute",
        left: width - w - 56,
        top: height - h - 64,
        width: w,
        height: h,
        borderRadius: 10,
        overflow: "hidden",
        border: "3px solid rgba(255,255,255,0.9)",
        boxShadow: "0 18px 50px rgba(0,0,0,0.55)",
        transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px)`,
        opacity: s,
        background: "#0A1720",
      }}
    >
      {existe ? (
        <OffthreadVideo src={staticFile(`real/${archivo}`)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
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
      <div style={{ position: "absolute", left: 16, top: 14, display: "flex", alignItems: "center", gap: 10, padding: "6px 14px", borderRadius: 6, background: "rgba(0,0,0,0.55)" }}>
        <div style={{ width: 16, height: 16, borderRadius: 8, background: ESTILO.imagenRealPunto }} />
        <div style={{ color: "#fff", fontFamily: CONDENSADA, fontWeight: 800, fontSize: 30, letterSpacing: "0.05em" }}>IMAGEN REAL</div>
      </div>
    </div>
  );
};
