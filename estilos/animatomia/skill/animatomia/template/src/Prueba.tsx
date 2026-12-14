import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { MOTOR_3D } from "./guion";
import { BokehDelante, Fondo, Viñeta } from "./escena/Fondo";
import { Escena3D } from "./escena/Escena3D";
import { useModeloGLB } from "./escena/ModeloGLB";
import { useModelosTemp } from "./escena/ModelosTemp";
import { Etiqueta } from "./hud/Etiqueta";
import { ImagenReal, Rotulo, Tarjeta } from "./hud/Paneles";
import { GraficoBeat } from "./hud/Graficos";
import { FPS, TOTAL, TRAMOS, tramoEn, type Tramo } from "./tiempos";

const HudBeat: React.FC<{ tramo: Tramo; glb: boolean }> = ({ tramo, glb }) => {
  const local = useCurrentFrame();
  const { fps } = useVideoConfig();
  const b = tramo.beat;
  const global = tramo.desde + local;
  return (
    <AbsoluteFill>
      {b.etiquetas?.map((e, i) => <Etiqueta key={i} e={e} local={local} global={global} glb={glb} actores={b.actores} />)}
      {b.rotulo ? <Rotulo texto={b.rotulo.texto} t={local - Math.round(b.rotulo.en * fps)} /> : null}
      {b.graficos?.map((g, i) => <GraficoBeat key={`g${i}`} g={g} t={local - Math.round(g.en * fps)} dur={tramo.dur - Math.round(g.en * fps)} />)}
      {b.tarjeta ? <Tarjeta {...b.tarjeta} t={local - Math.round(b.tarjeta.en * fps)} /> : null}
      {b.imagenReal ? <ImagenReal archivo={b.imagenReal.archivo} zoom={b.imagenReal.zoom} credito={b.imagenReal.credito} t={local - Math.round(b.imagenReal.en * fps)} /> : null}
    </AbsoluteFill>
  );
};

/** Planos que ya tienen su vídeo de Blender en public/blender/<id>.mp4 (se comprueba una vez al cargar). */
function useBeatsBlender(): Set<string> | null {
  const [listo, setListo] = useState<Set<string> | null>(MOTOR_3D === "blender" ? null : new Set());
  const [handle] = useState(() => delayRender("Buscando los vídeos de Blender"));
  useEffect(() => {
    if (MOTOR_3D !== "blender") {
      continueRender(handle);
      return;
    }
    Promise.all(
      TRAMOS.map((t) =>
        fetch(staticFile(`blender/${t.beat.id}.mp4`), { method: "HEAD" })
          .then((r) => (r.ok ? t.beat.id : null))
          .catch(() => null),
      ),
    ).then((ids) => {
      setListo(new Set(ids.filter((x): x is string => !!x)));
      continueRender(handle);
    });
  }, [handle]);
  return listo;
}

/** El lienzo three.js (y su fondo 2D) solo en los planos que no tienen vídeo de Blender. */
const SoloSinBlender: React.FC<{ blender: Set<string>; children: React.ReactNode }> = ({ blender, children }) => {
  const frame = useCurrentFrame();
  return blender.has(tramoEn(frame).beat.id) ? null : <>{children}</>;
};

/** Fondo de estudio (2D) solo en los planos de estudio: los demás escenarios pintan su propio cielo o agua. */
const FondoSiEstudio: React.FC<{ capa: "fondo" | "delante" }> = ({ capa }) => {
  const frame = useCurrentFrame();
  const esc = tramoEn(frame).beat.escenario ?? "estudio";
  if (esc !== "estudio") return null;
  return capa === "fondo" ? <Fondo /> : <BokehDelante />;
};

/** Sonido del beat: voz, «pop» por etiqueta, «ding» en rótulos/tarjetas y golpe en el corte a rayos X. */
const AudioBeat: React.FC<{ tramo: Tramo; anterior?: Tramo }> = ({ tramo, anterior }) => {
  const b = tramo.beat;
  const f = (s: number) => Math.round(s * FPS);
  return (
    <>
      {tramo.voz?.archivo ? <Audio src={staticFile(tramo.voz.archivo)} /> : null}
      {b.etiquetas?.map((e, i) => (
        <Sequence key={`pop${i}`} from={f(e.en)} layout="none">
          <Audio src={staticFile("audio/sfx/pop.wav")} volume={0.55} />
        </Sequence>
      ))}
      {b.rotulo ? (
        <Sequence from={f(b.rotulo.en)} layout="none">
          <Audio src={staticFile("audio/sfx/ding.wav")} volume={0.45} />
        </Sequence>
      ) : null}
      {b.tarjeta ? (
        <Sequence from={f(b.tarjeta.en)} layout="none">
          <Audio src={staticFile("audio/sfx/ding.wav")} volume={0.35} />
        </Sequence>
      ) : null}
      {b.graficos?.map((g, i) =>
        g.tipo === "fuente" ? null : (
          <Sequence key={`gd${i}`} from={f(g.en)} layout="none">
            <Audio src={staticFile("audio/sfx/ding.wav")} volume={0.3} />
          </Sequence>
        ),
      )}
      {b.imagenReal ? (
        <Sequence from={f(b.imagenReal.en)} layout="none">
          <Audio src={staticFile("audio/sfx/pop.wav")} volume={0.45} />
        </Sequence>
      ) : null}
      {b.rayosX && !anterior?.beat.rayosX ? <Audio src={staticFile("audio/sfx/rayos.wav")} volume={0.6} /> : null}
    </>
  );
};

export const Prueba: React.FC = () => {
  // se decide primero qué mantis usar (GLB o por código): el lienzo 3D y las anclas de las etiquetas dependen
  // de ello, y ThreeCanvas solo repinta al cambiar de fotograma
  const modelo = useModeloGLB();
  const temp = useModelosTemp();
  const blender = useBeatsBlender();
  if (modelo.tipo === "cargando" || !temp.listo || !blender) return null;
  const glb = modelo.tipo === "ok";
  return (
    <AbsoluteFill style={{ backgroundColor: "#000C14" }}>
      <SoloSinBlender blender={blender}>
        <FondoSiEstudio capa="fondo" />
        <Escena3D modelo={modelo} temp={temp} />
        <FondoSiEstudio capa="delante" />
      </SoloSinBlender>
      {TRAMOS.filter((t) => blender.has(t.beat.id)).map((t) => (
        <Sequence key={`v${t.beat.id}`} from={t.desde} durationInFrames={t.dur} name={`${t.beat.id} · Blender`}>
          <OffthreadVideo src={staticFile(`blender/${t.beat.id}.mp4`)} muted style={{ width: "100%", height: "100%" }} />
        </Sequence>
      ))}
      <Viñeta />
      {TRAMOS.map((t, i) => (
        <Sequence key={t.beat.id} from={t.desde} durationInFrames={t.dur} name={`${t.beat.id} · ${t.beat.texto.slice(0, 30)}`}>
          <HudBeat tramo={t} glb={glb} />
          <AudioBeat tramo={t} anterior={TRAMOS[i - 1]} />
        </Sequence>
      ))}
      <Audio
        src={staticFile("audio/sfx/musica.wav")}
        volume={(f) => 0.16 * Math.min(f / 20, 1) * Math.min((TOTAL - f) / 25, 1)}
      />
    </AbsoluteFill>
  );
};
