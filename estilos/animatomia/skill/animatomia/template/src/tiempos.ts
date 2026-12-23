import vozJson from "../public/audio/voz.json";
import fijosJson from "../public/audio/tramos_fijos.json";
import { GUION, SHORT, anclaPalabra, type Beat } from "./guion";

export const FPS = 30;
/** aire tras cada frase: narración continua (la siguiente frase entra nada más cortar) */
const AIRE = 0.15;
const MINIMO = 2.4;

type Voz = { archivo: string | null; duracion: number; palabras?: [string, number][] };
const VOZ = vozJson as unknown as Record<string, Voz>;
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

/** Palabras ancladas con P(…) que no se encontraron en la locución de su plano (las lista npm run comprobar). */
export const PALABRAS_PERDIDAS: { beat: string; palabra: string }[] = [];

const normal = (w: string) => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ]/g, "");

/** Segundo del plano en que se dice la palabra (prefijo: «pájaro» casa con «pájaros»); se adelanta 0,1 s. */
function segundoDe(beat: Beat, palabra: string, vez: number): number | null {
  const voz = VOZ[beat.id];
  const lista: [string, number][] = voz?.palabras ?? beat.texto.split(/\s+/).map((w, i) => [w, i / 2.6] as [string, number]);
  const buscada = normal(palabra);
  let n = 0;
  for (const [w, t] of lista) {
    const x = normal(w);
    if (x === buscada || (buscada.length >= 4 && x.startsWith(buscada)) || (x.length >= 4 && buscada.startsWith(x) && buscada.length - x.length <= 2)) {
      n += 1;
      if (n === vez) return Math.max(0, t - 0.1);
    }
  }
  return null;
}

/** Cambia en el plano cada `en`/`fin` hecho con P("palabra") por su segundo real (una vez, al cargar). */
function resolverPalabras(beat: Beat) {
  const visitar = (o: unknown) => {
    if (Array.isArray(o)) return o.forEach(visitar);
    if (!o || typeof o !== "object") return;
    const r = o as Record<string, unknown>;
    for (const k of Object.keys(r)) {
      const v = r[k];
      if (typeof v === "number" && v <= -1000) {
        const a = anclaPalabra(v);
        const t = a ? segundoDe(beat, a.palabra, a.vez) : null;
        if (t === null) PALABRAS_PERDIDAS.push({ beat: beat.id, palabra: a?.palabra ?? "?" });
        r[k] = (t ?? 0) + (a?.ajuste ?? 0);
      } else if (v && typeof v === "object") visitar(v);
    }
  };
  visitar(beat);
}

function construir(guion: Beat[]): Tramo[] {
  guion.forEach(resolverPalabras);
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
