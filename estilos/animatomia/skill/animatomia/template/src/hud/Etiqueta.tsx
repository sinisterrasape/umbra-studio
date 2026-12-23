import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ESTILO, type Actor, type Etiqueta as TEtiqueta } from "../guion";
import { transformActor } from "../escena/Animales";
import { aPantalla } from "../escena/camara";
import * as THREE from "three";
import { anclasPara } from "../escena/Mantis";
import { estadoMantis, matrizMantis } from "../escena/estado";
import { DIN, SANS } from "./fuentes";

/** Corchetes de color en las cuatro esquinas (etiquetas v2 de las referencias). */
export const Corchetes: React.FC<{ w: number; h: number; color: string; lado?: number; grosor?: number }> = ({ w, h, color, lado = 18, grosor = 4 }) => {
  const s = { position: "absolute" as const, width: lado, height: lado, borderColor: color, borderStyle: "solid", borderWidth: 0 };
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, pointerEvents: "none" }}>
      <div style={{ ...s, left: 0, top: 0, borderLeftWidth: grosor, borderTopWidth: grosor }} />
      <div style={{ ...s, right: 0, top: 0, borderRightWidth: grosor, borderTopWidth: grosor }} />
      <div style={{ ...s, left: 0, bottom: 0, borderLeftWidth: grosor, borderBottomWidth: grosor }} />
      <div style={{ ...s, right: 0, bottom: 0, borderRightWidth: grosor, borderBottomWidth: grosor }} />
    </div>
  );
};

const TAM_SUB = 34;

/**
 * Etiqueta anclada a un punto del animal: punto + línea guía que se dibuja en ~0,25 s y caja con corchetes.
 * `local` = fotograma dentro del plano; `global` = fotograma de la composición (para proyectar con la cámara).
 */
export const Etiqueta: React.FC<{ e: TEtiqueta; local: number; global: number; glb: boolean; actores?: Actor[] }> = ({ e, local, global, glb, actores }) => {
  const { fps, width, height } = useVideoConfig();
  const inicio = Math.round(e.en * fps);
  if (local < inicio) return null;
  const t = local - inicio;
  // se va con un fundido de 0,25 s (por defecto 3,5 s después de entrar, como en la referencia)
  const salida = Math.round((e.fin ?? e.en + 3.5) * fps);
  if (local >= salida + Math.round(0.25 * fps)) return null;
  const sale = interpolate(local, [salida, salida + Math.round(0.25 * fps)], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const v1 = ESTILO.etiqueta === "v1";
  const color = e.color ?? (ESTILO.etiqueta === "v1" ? ESTILO.etiquetaV1 : ESTILO.acento);
  const TAM_TITULO = e.tam ?? 64;
  // ancla con nombre: punto del cuerpo de la mantis (sigue su posición en la escena); si no, punto fijo
  // ancla en un actor: sigue su recorrido (posición del actor + desfase)
  let anclaP: THREE.Vector3;
  if (Array.isArray(e.ancla)) anclaP = new THREE.Vector3(...e.ancla);
  else if (typeof e.ancla === "object") {
    const a = actores?.[e.ancla.actor];
    const m = estadoMantis(global); // mismo reloj que la escena 3D (respeta la cámara lenta)
    anclaP = a ? transformActor(a, m.tAnim, m.dur).pos.add(new THREE.Vector3(...(e.ancla.desfase ?? [0, 0, 0]))) : new THREE.Vector3();
  } else anclaP = anclasPara(glb)[e.ancla].clone().applyMatrix4(matrizMantis(estadoMantis(global)));
  const [ax, ay] = aPantalla(global, anclaP, width, height);

  // tamaño estimado de la caja (letra condensada: ~0,5 em por carácter)
  const w = Math.max(e.texto.length * TAM_TITULO * 0.62, (e.sub?.length ?? 0) * TAM_SUB * 0.5) + 64 + (v1 ? 18 : 0);
  const h = TAM_TITULO + 34 + (e.sub ? TAM_SUB + 8 : 0);
  const bx = e.caja[0] * width;
  const by = e.caja[1] * height;
  // la línea llega al lado de la caja más cercano al ancla
  const ex = ax < bx ? bx : ax > bx + w ? bx + w : bx + w / 2;
  const ey = ay < by ? by : ay > by + h ? by + h : by + h / 2;

  const linea = interpolate(t, [0, 0.25 * fps], [0, 1], { extrapolateRight: "clamp" });
  const punto = spring({ frame: t, fps, config: { damping: 12, stiffness: 220 } });
  const caja = spring({ frame: t - Math.round(0.2 * fps), fps, config: { damping: 14, stiffness: 180 } });

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: sale }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <line x1={ax} y1={ay} x2={ax + (ex - ax) * linea} y2={ay + (ey - ay) * linea} stroke={color} strokeWidth={4} strokeLinecap="round" />
        <circle cx={ax} cy={ay} r={11 * punto} fill="none" stroke={color} strokeWidth={3} opacity={0.6} />
        <circle cx={ax} cy={ay} r={6 * punto} fill={color} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: bx,
          top: by,
          width: w,
          height: h,
          opacity: caja,
          transform: `scale(${interpolate(caja, [0, 1], [0.86, 1])})`,
          transformOrigin: `${ex - bx}px ${ey - by}px`,
        }}
      >
        {v1 ? (
          <>
            {/* v1 (vídeo del caracol): caja gris oscura redondeada, borde fino y barra de color a la izquierda */}
            <div style={{ position: "absolute", inset: 0, background: "rgba(18, 23, 31, 0.9)", borderRadius: 8, border: "1.5px solid rgba(160, 170, 180, 0.35)" }} />
            <div style={{ position: "absolute", left: 14, top: 14, bottom: 14, width: 6, borderRadius: 3, background: color }} />
          </>
        ) : (
          <>
            <div style={{ position: "absolute", inset: 0, background: "rgba(3, 14, 20, 0.82)" }} />
            <Corchetes w={w} h={h} color={color} lado={22} grosor={5} />
          </>
        )}
        <div style={{ position: "absolute", left: v1 ? 30 : 0, right: 0, top: 14, textAlign: "center", fontFamily: v1 ? SANS : DIN }}>
          <div style={{ color: "#FFFFFF", fontSize: TAM_TITULO, fontWeight: 800, letterSpacing: "0.03em", lineHeight: 1.05, textTransform: "uppercase" }}>{e.texto}</div>
          {e.sub ? <div style={{ color: "#CFE9F2", fontSize: TAM_SUB, fontWeight: 600, marginTop: 6 }}>{e.sub}</div> : null}
        </div>
      </div>
    </div>
  );
};
