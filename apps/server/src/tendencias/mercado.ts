// Cómo está un nicho en un idioma: cuántos canales propios tiene y lo fuertes que son.
import { pareceIdioma } from './idiomas.js';
import { tituloOriginal, type VideoYT } from './youtube.js';

export const LARGO = 180, DIA = 86400000;
export const mediana = (xs: number[]) => { const o = [...xs].sort((a, b) => a - b), m = o.length >> 1; return !o.length ? 0 : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

export interface VideoDestacado { id: string; titulo: string; vistas: number; segundos: number; dias: number | null; outlier: number }
/** Cada vídeo largo frente a lo normal del canal. Los de menos de una semana no cuentan para lo normal: aún están sumando vistas. */
export function valorar(videos: VideoYT[], hoy = Date.now()): { base: number; videos: VideoDestacado[] } {
  const largos = videos.filter((v) => v.segundos >= LARGO && v.vistas > 0);
  const asentados = largos.filter((v) => !v.fecha || hoy - v.fecha > 7 * DIA);
  const base = mediana((asentados.length >= 3 ? asentados : largos).map((v) => v.vistas));
  return { base, videos: largos.map((v) => ({ id: v.id, titulo: v.titulo, vistas: v.vistas, segundos: v.segundos, dias: v.fecha ? Math.max(0, Math.round((hoy - v.fecha) / DIA)) : null, outlier: base ? Math.round((v.vistas / base) * 10) / 10 : 0 })) };
}
/** Vídeos largos publicados en los últimos 30 días. */
export const ritmo = (videos: VideoYT[], hoy = Date.now()) => videos.filter((v) => v.segundos >= LARGO && v.fecha && hoy - v.fecha <= 30 * DIA).length;

export interface Candidato { ref: string; idioma: string; puntos: number; muestra: VideoYT; fuentes?: string[] }
/** Junta por canal los vídeos de una búsqueda. */
export function sumarCandidatos(mapa: Map<string, Candidato>, videos: VideoYT[], idioma: string, menos: string) {
  for (const v of videos) {
    if (!v.canalId || v.canalId === menos || v.segundos < LARGO) continue;
    const k = `${idioma} ${v.canalId}`, c = mapa.get(k) ?? { ref: v.canalId, idioma, puntos: 0, muestra: v };
    c.puntos += Math.log10(v.vistas + 10);
    if (v.vistas > c.muestra.vistas) c.muestra = v;
    mapa.set(k, c);
  }
}
/** Los que publican de verdad en ese idioma. Uno doblado o traducido se nota: su título original no es el que enseña YouTube allí. */
export async function nativos(candidatos: Candidato[], idioma: string, cuantos: number): Promise<{ mirados: number; propios: Candidato[] }> {
  const lista = [...candidatos].sort((x, y) => y.puntos - x.puntos).slice(0, cuantos);
  const r = await Promise.all(lista.map(async (c) => {
    const t = await tituloOriginal(c.muestra.id);
    return (!t || t.trim() === c.muestra.titulo.trim()) && pareceIdioma([t ?? c.muestra.titulo], idioma) ? c : null;
  }));
  return { mirados: lista.length, propios: r.filter((c): c is Candidato => !!c) };
}

export type Nivel = 'libre' | 'hueco' | 'competido' | 'duro';
/** «propios»: canales de ese idioma que salen al buscar. «Fuerte»: desde 100 mil suscriptores o 50 mil vistas de costumbre. */
export function nivel(propios: number, canales: { suscriptores: number | null; mediana: number }[]): Nivel {
  const fuertes = canales.filter((c) => (c.suscriptores ?? 0) >= 100_000 || c.mediana >= 50_000).length;
  if (!fuertes) return propios <= 1 ? 'libre' : 'hueco';
  if (fuertes >= 3) return 'duro';
  return propios <= 4 && fuertes === 1 ? 'hueco' : 'competido';
}
