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
import { Cota, Enfocar, Lupa, Sello } from "./hud/Sellos";
import { TOTAL, TRAMOS, tramoEn, usarVariante, type Tramo, type Variante } from "./tiempos";
import { MUSICA, sonidosDe, volumenMusica } from "./sonidos";

const HudBeat: React.FC<{ tramo: Tramo; glb: boolean; video: string | null }> = ({ tramo, glb, video }) => {
  const local = useCurrentFrame();
  const { fps } = useVideoConfig();
  const b = tramo.beat;
  const global = tramo.desde + local;
  return (
    <AbsoluteFill>
      {b.lupa ? <Lupa l={b.lupa} local={local} global={global} video={video} /> : null}
      {b.medidas?.map((m, i) => <Cota key={`m${i}`} m={m} local={local} global={global} />)}
      {b.enfoques?.map((e, i) => <Enfocar key={`f${i}`} e={e} local={local} global={global} actores={b.actores} />)}
      {b.etiquetas?.map((e, i) => <Etiqueta key={i} e={e} local={local} global={global} glb={glb} actores={b.actores} />)}
      {b.rotulo ? <Rotulo texto={b.rotulo.texto} t={local - Math.round(b.rotulo.en * fps)} /> : null}
      {b.graficos?.map((g, i) => <GraficoBeat key={`g${i}`} g={g} t={local - Math.round(g.en * fps)} dur={tramo.dur - Math.round(g.en * fps)} />)}
      {b.tarjeta ? <Tarjeta {...b.tarjeta} t={local - Math.round(b.tarjeta.en * fps)} /> : null}
      {b.imagenReal ? (
        <ImagenReal
          archivo={b.imagenReal.archivo}
          zoom={b.imagenReal.zoom}
          credito={b.imagenReal.credito}
          pantalla={b.imagenReal.pantalla}
          t={local - Math.round(b.imagenReal.en * fps)}
          resta={b.imagenReal.fin !== undefined ? Math.round(b.imagenReal.fin * fps) - local : undefined}
        />
      ) : null}
      {b.sellos?.map((s, i) => <Sello key={`s${i}`} s={s} local={local} />)}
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

/** Sonido del beat: voz y efectos (src/sonidos.ts). `sinVoz`: solo efectos (base de los doblajes). */
const AudioBeat: React.FC<{ tramo: Tramo; anterior?: Tramo; sinVoz?: boolean }> = ({ tramo, anterior, sinVoz }) => (
  <>
    {tramo.voz?.archivo && !sinVoz ? <Audio src={staticFile(tramo.voz.archivo)} /> : null}
    {sonidosDe(tramo, anterior).map((x, i) => (
      <Sequence key={`sfx${i}`} from={x.en} layout="none">
        <Audio src={staticFile(x.archivo)} volume={x.volumen} />
      </Sequence>
    ))}
  </>
);

type Props = { sinVoz?: boolean };

/** Vídeo largo horizontal 16:9 (GUION). */
export const Prueba: React.FC<Props> = (p) => <Video variante="largo" {...p} />;
/** Short vertical 9:16 (SHORT): sus planos de Blender se renderizan en vertical (npm run blender-*-short). */
export const Short: React.FC<Props> = (p) => <Video variante="short" {...p} />;

const Video: React.FC<Props & { variante: Variante }> = ({ variante, sinVoz }) => {
  // la variante va antes que nada: cámara, estado del animal y etiquetas leen sus planos
  usarVariante(variante);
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
          <HudBeat tramo={t} glb={glb} video={blender.has(t.beat.id) ? `blender/${t.beat.id}.mp4` : null} />
          <AudioBeat tramo={t} anterior={TRAMOS[i - 1]} sinVoz={sinVoz} />
        </Sequence>
      ))}
      <Audio src={staticFile(MUSICA.archivo)} volume={(f) => volumenMusica(f, TOTAL)} />
    </AbsoluteFill>
  );
};
