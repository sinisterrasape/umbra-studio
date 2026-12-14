import vozJson from "../public/audio/voz.json";
import fijosJson from "../public/audio/tramos_fijos.json";
import { GUION, SHORT, type Beat } from "./guion";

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

/** «largo» = vídeo horizontal 16:9 (GUION) · «short» = vertical 9:16 (SHORT). */
export type Variante = "largo" | "short";

function construir(guion: Beat[]): Tramo[] {
  let cursor = 0;
  return guion.map((beat, indice) => {
    const voz = VOZ[beat.id];
    const seg = Math.max((voz?.duracion ?? 2.5) + AIRE, MINIMO);
    const dur = FIJOS[beat.id] ?? Math.round(seg * FPS);
    const t: Tramo = { beat, indice, desde: cursor, dur, voz };
    cursor += dur;
    return t;
  });
}
const total = (tramos: Tramo[]) => tramos.reduce((s, t) => s + t.dur, 0) + Math.round(0.6 * FPS);

export const TRAMOS_LARGO = construir(GUION);
export const TRAMOS_SHORT = construir(SHORT);
export const TOTAL_LARGO = total(TRAMOS_LARGO);
export const TOTAL_SHORT = total(TRAMOS_SHORT);
export const MEDIDAS: Record<Variante, { ancho: number; alto: number }> = { largo: { ancho: 1920, alto: 1080 }, short: { ancho: 1080, alto: 1920 } };

// La variante activa: la elige la composición (Prueba / Short) o el script (--short) antes de usar TRAMOS.
// Cámara, estado del animal y etiquetas leen siempre la activa (enlaces vivos de los módulos ES).
export let VARIANTE: Variante = "largo";
export let TRAMOS: Tramo[] = TRAMOS_LARGO;
export let TOTAL = TOTAL_LARGO;

export function usarVariante(v: Variante) {
  if (v === VARIANTE) return;
  VARIANTE = v;
  TRAMOS = v === "short" ? TRAMOS_SHORT : TRAMOS_LARGO;
  TOTAL = v === "short" ? TOTAL_SHORT : TOTAL_LARGO;
}

/** Scripts: `--short` (o VARIANTE=short) trabaja con el Short. */
export function varianteDeArgumentos(argv = process.argv): Variante {
  const v: Variante = argv.includes("--short") || process.env.VARIANTE === "short" ? "short" : "largo";
  usarVariante(v);
  return v;
}

export function tramoEn(frame: number): Tramo {
  for (const t of TRAMOS) if (frame < t.desde + t.dur) return t;
  return TRAMOS[TRAMOS.length - 1];
}
