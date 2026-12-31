// Lo que cuentan las medidas: un vídeo paso a paso y una estimación aproximada para el siguiente.
import { db } from '../db.js';
import { deProyecto, EQUIPO } from './medidor.js';

export interface Fila {
  proyecto_id: string | null; familia: string | null; estilo: string | null; fase: string | null; duracion: number | null; tipo: 'ia' | 'programa'; nombre: string; modelo: string | null;
  segundos: number; ok: number; nuevos: number | null; releidos: number | null; salida: number | null; pensado: number | null; arranque: number | null; llamadas: number | null; negadas: number | null;
  parcial: number | null; cpu: number | null; ram: number | null; gpu: number | null; vram: number | null; compartido: number; equipo: string | null; inicio: string;
}
export const deVideo = (id: string) => db.prepare('SELECT * FROM medidas WHERE proyecto_id = ? ORDER BY inicio, id').all(id) as Fila[];
export const videos = () => db.prepare('SELECT proyecto_id AS id, estilo, duracion, count(*) AS pasos FROM medidas WHERE estilo IS NOT NULL GROUP BY proyecto_id ORDER BY min(inicio)').all() as { id: string; estilo: string; duracion: number | null; pasos: number }[];

const mediana = (x: number[]) => { const o = [...x].sort((a, b) => a - b), m = o.length >> 1; return !o.length ? null : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
export interface Paso { fase: string; tipo: 'ia' | 'programa'; ia: string | null; segundos: number; nuevos: number | null; releidos: number | null; salida: number | null; videos: number; otroEquipo: boolean }

/**
 * Cuánto costaría un vídeo de ese estilo y duración, por fase: la mediana de los vídeos medidos de su familia, en proporción a la duración.
 * «lejos»: ninguno dura parecido (menos del doble o de la mitad). Cada paso tiene una parte fija, así que un vídeo corto calculado con uno largo sale demasiado barato.
 * No cuentan las fases que se cortaron o cambiaron de IA. Los programas se miran primero en este mismo equipo.
 */
export function estimar(estilo: string, duracion: number): { pasos: Paso[]; segundos: number; videos: number; lejos: boolean } {
  const { familia } = deProyecto({ estilo, opciones: null });
  const filas = db.prepare('SELECT * FROM medidas WHERE familia = ? AND proyecto_id IS NOT NULL ORDER BY inicio, id').all(familia) as Fila[];
  const grupos = new Map<string, { fase: string; tipo: 'ia' | 'programa'; ia: string | null; casos: { s: number; n: number | null; l: number | null; o: number | null; aqui: boolean; p: string }[] }>();
  for (const id of new Set(filas.map((f) => f.proyecto_id))) for (const fase of new Set(filas.map((f) => f.fase))) for (const tipo of ['ia', 'programa'] as const) {
    let suyas = filas.filter((f) => f.proyecto_id === id && f.fase === fase && f.tipo === tipo);
    if (tipo === 'ia' && (suyas.some((f) => !f.ok) || new Set(suyas.map((f) => f.nombre)).size > 1)) continue;
    // De un programa repetido solo vale la última vez que salió bien.
    if (tipo === 'programa') suyas = [...new Map(suyas.filter((f) => f.ok).map((f) => [f.nombre, f])).values()];
    if (!suyas.length || !fase) continue;
    const ia = tipo === 'ia' ? suyas[0].nombre : null, k = `${fase}|${tipo}|${ia}`, d = suyas[0].duracion, por = d ? duracion / d : 1;
    const suma = (c: 'nuevos' | 'releidos' | 'salida') => (suyas.every((f) => f[c] === null) ? null : suyas.reduce((s, f) => s + (f[c] ?? 0), 0) * por);
    if (!grupos.has(k)) grupos.set(k, { fase, tipo, ia, casos: [] });
    grupos.get(k)!.casos.push({ s: suyas.reduce((s, f) => s + f.segundos, 0) * por, n: suma('nuevos'), l: suma('releidos'), o: suma('salida'), aqui: suyas.every((f) => f.equipo === EQUIPO), p: id! });
  }
  const pasos = [...grupos.values()].map((g): Paso => {
    const aqui = g.casos.filter((c) => c.aqui), usa = g.tipo === 'programa' && aqui.length ? aqui : g.casos;
    const de = (c: 'n' | 'l' | 'o') => { const m = mediana(usa.map((x) => x[c]).filter((x) => x !== null)); return m === null ? null : Math.round(m); };
    return { fase: g.fase, tipo: g.tipo, ia: g.ia, segundos: Math.round(mediana(usa.map((c) => c.s))!), nuevos: de('n'), releidos: de('l'), salida: de('o'), videos: usa.length, otroEquipo: g.tipo === 'programa' && !aqui.length };
  });
  // El total, con una sola IA por fase: la que más veces se ha medido.
  const elegida = new Map<string, Paso>();
  for (const p of pasos) { const k = `${p.fase}|${p.tipo}`, x = elegida.get(k); if (!x || p.videos > x.videos) elegida.set(k, p); }
  return { pasos, segundos: [...elegida.values()].reduce((s, p) => s + p.segundos, 0), videos: new Set(filas.map((f) => f.proyecto_id)).size, lejos: !filas.some((f) => f.duracion && duracion / f.duracion <= 2 && f.duracion / duracion <= 2) };
}
