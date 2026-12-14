import vozJson from "../public/audio/voz.json";
import fijosJson from "../public/audio/tramos_fijos.json";
import { GUION, type Beat } from "./guion";

export const FPS = 30;
/** aire tras cada frase: narración continua (la siguiente frase entra nada más cortar) */
const AIRE = 0.15;
const MINIMO = 2.4;

type Voz = { archivo: string | null; duracion: number };
const VOZ = vozJson as Record<string, Voz>;
/** fotogramas fijos por beat (p. ej. los clips ya renderizados en Blender): si existen, mandan sobre la voz */
const FIJOS = fijosJson as Record<string, number>;

export type Tramo = {
  beat: Beat;
  indice: number;
  desde: number; // fotograma
  dur: number; // fotogramas
  voz: Voz | undefined;
};

export const TRAMOS: Tramo[] = (() => {
  let cursor = 0;
  return GUION.map((beat, indice) => {
    const voz = VOZ[beat.id];
    const seg = Math.max((voz?.duracion ?? 2.5) + AIRE, MINIMO);
    const dur = FIJOS[beat.id] ?? Math.round(seg * FPS);
    const t: Tramo = { beat, indice, desde: cursor, dur, voz };
    cursor += dur;
    return t;
  });
})();

export const TOTAL = TRAMOS.reduce((s, t) => s + t.dur, 0) + Math.round(0.6 * FPS);

export function tramoEn(frame: number): Tramo {
  for (const t of TRAMOS) if (frame < t.desde + t.dur) return t;
  return TRAMOS[TRAMOS.length - 1];
}
