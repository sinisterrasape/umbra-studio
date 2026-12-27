// Lectura pública de YouTube para Tendencias: búsquedas y listas de vídeos con yt-dlp, y títulos originales con oEmbed.
// Pocas consultas y de dos en dos. Si YouTube pide confirmar que no es un robot, se para y se avisa: nunca se intenta saltar.
import { ejecutar } from '../util.js';

const falso = process.env.PLATAFORMA_YTDLP_FAKE;
const PROGRAMA = falso ? [process.execPath, falso] : ['yt-dlp'];
const OEMBED = () => process.env.UMBRA_OEMBED ?? 'https://www.youtube.com/oembed';

/** YouTube no deja seguir (robot o demasiadas consultas): hay que esperar, no insistir. */
export class Frenado extends Error {
  constructor() { super('YouTube ha pedido una pausa por demasiadas consultas. Espera un rato, mejor una hora, antes de buscar otra vez'); }
}

export interface VideoYT { id: string; titulo: string; vistas: number; segundos: number; fecha: number | null; canalId?: string; usuario?: string; canal?: string }

async function leer(url: string, cuantos: number, idioma?: string): Promise<any> {
  const [cmd, ...previos] = PROGRAMA;
  const r = await ejecutar(cmd, [...previos, '--ignore-config', '--flat-playlist', '-J', '--no-progress', '--playlist-end', String(cuantos),
    '--extractor-args', 'youtubetab:approximate_date', ...(idioma ? ['--extractor-args', `youtube:lang=${idioma}`] : []), url], { timeoutMs: 60000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
  if (/not a bot|HTTP Error 429|too many requests/i.test(r.error)) throw new Frenado();
  if (r.codigo !== 0) throw new Error(r.codigo === -1 && !r.error.includes('ERROR') ? 'No se pudo abrir yt-dlp: mira «Herramientas» en Ajustes' : r.error.trim().split(/\r?\n/).pop()!.slice(0, 200));
  return JSON.parse(r.salida);
}

const video = (e: any): VideoYT => ({
  id: String(e.id), titulo: String(e.title ?? ''), vistas: Number(e.view_count) || 0, segundos: Number(e.duration) || 0,
  fecha: e.timestamp ? e.timestamp * 1000 : null, canalId: e.channel_id ?? undefined, usuario: e.uploader_id ?? undefined, canal: e.channel ?? undefined,
});
const esVideo = (e: any) => /^[\w-]{11}$/.test(e?.id ?? '') && !String(e.url ?? '').includes('/shorts/');

/** Vídeos del último año sobre una consulta, con los títulos en ese idioma. */
export async function buscarVideos(consulta: string, idioma: string, cuantos = 25): Promise<VideoYT[]> {
  const d = await leer(`https://www.youtube.com/results?search_query=${encodeURIComponent(consulta)}&sp=EgQIBRAB`, cuantos, idioma);
  return (d.entries ?? []).filter(esVideo).map(video);
}

/** Últimos vídeos largos de un canal. Sin idioma: con él, yt-dlp lee «16 mil» como 16. Los títulos pueden venir traducidos. */
export async function videosDeCanal(ref: string, cuantos = 30) {
  const d = await leer(`https://www.youtube.com/${ref.startsWith('@') ? encodeURI(ref) : `channel/${ref}`}/videos`, cuantos);
  return { id: String(d.channel_id ?? ''), nombre: String(d.channel ?? ''), usuario: (d.uploader_id ?? null) as string | null, videos: (d.entries ?? []).filter(esVideo).map(video) as VideoYT[] };
}

/** Suscriptores (redondeados por YouTube), o null si no aparecen. */
export async function suscriptores(id: string, usuario: string | null, nombre: string): Promise<number | null> {
  const d = await leer(`https://www.youtube.com/results?search_query=${encodeURIComponent(usuario ?? nombre)}&sp=EgIQAg%253D%253D`, 5);
  return (d.entries ?? []).find((e: any) => e.id === id || e.channel_id === id)?.channel_follower_count ?? null;
}

/** Cuánto dura un vídeo. Pide su ficha a YouTube: solo de uno en uno y cuando la persona lo elige. */
export async function segundosDe(id: string): Promise<number> {
  const [cmd, ...previos] = PROGRAMA;
  const r = await ejecutar(cmd, [...previos, '--ignore-config', '--no-playlist', '--skip-download', '--print', 'duration', `https://www.youtube.com/watch?v=${id}`], { timeoutMs: 60000 });
  if (/not a bot|HTTP Error 429|too many requests/i.test(r.error)) throw new Frenado();
  const s = Math.round(Number(r.salida.trim()));
  if (r.codigo !== 0 || !s) throw new Error('YouTube no deja abrir ese vídeo: puede ser privado, un directo o tener límite de edad');
  return s;
}

/** Título tal como lo escribió el autor (YouTube traduce los demás) y de quién es el vídeo. */
export async function fichaPublica(id: string): Promise<{ titulo: string; canal: string | null } | null> {
  try {
    const r = await fetch(`${OEMBED()}?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const d = await r.json() as { title?: string; author_url?: string };
    return { titulo: String(d.title), canal: refDeCanal(d.author_url ?? '') };
  } catch { return null; }
}
export const tituloOriginal = async (id: string) => (await fichaPublica(id))?.titulo ?? null;

/** «@canal» o el id de un canal, a partir de lo que se pega. Null si no es un canal. */
export function refDeCanal(texto: string): string | null {
  const t = texto.trim();
  if (/^@[^\s/?#]+$/.test(t)) return t;
  const m = t.match(/^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(?:(@[^\s/?#]+)|channel\/(UC[\w-]{22}))/i);
  return m ? (m[1] ? decodeURIComponent(m[1]) : m[2]) : null;
}
