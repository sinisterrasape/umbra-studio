import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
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
  if (modelo.tipo === "cargando" || !temp.listo) return null;
  const glb = modelo.tipo === "ok";
  return (
    <AbsoluteFill style={{ backgroundColor: "#000C14" }}>
      <FondoSiEstudio capa="fondo" />
      <Escena3D modelo={modelo} temp={temp} />
      <FondoSiEstudio capa="delante" />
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
