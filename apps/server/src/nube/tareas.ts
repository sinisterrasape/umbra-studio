// Lo que el celular pide y tarda más que una petición (clonar una voz, hacerle decir algo): se empieza, se contesta enseguida con
// un número y el celular pregunta por él. Y los archivos elegidos en el celular, que llegan a trozos y en orden.
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';

const tareas = new Map<string, { fin: number; r?: { valor?: unknown; error?: string } }>();
const OLVIDO = 30 * 60_000;

export function empezar(f: () => Promise<unknown>): { tarea: string } {
  for (const [k, t] of tareas) if (t.fin && Date.now() - t.fin > OLVIDO) tareas.delete(k);
  if ([...tareas.values()].filter((t) => !t.fin).length >= 4) throw new Error('Tu ordenador ya está haciendo varias cosas. Espera a que termine alguna');
  const tarea = randomUUID(), t: { fin: number; r?: { valor?: unknown; error?: string } } = { fin: 0 };
  tareas.set(tarea, t);
  f().then((valor) => { t.r = { valor }; }, (e) => { t.r = { error: e instanceof Error ? e.message : String(e) }; }).finally(() => { t.fin = Date.now(); });
  return { tarea };
}
export function mirarTarea(id: string): { lista: boolean; valor?: unknown } {
  const t = tareas.get(id);
  if (!t) throw new Error('Umbra se cerró a medias en tu ordenador: inténtalo otra vez');
  if (t.r?.error !== undefined) throw new Error(t.r.error);
  return t.r ? { lista: true, valor: t.r.valor } : { lista: false };
}

const MAX = 25e6, trozos = new Map<string, { datos: Buffer[]; tam: number; visto: number }>();
/** Junta un archivo. Devuelve null mientras falten trozos. */
export function reunir(de: string, d: { subida?: unknown; n?: unknown; ultimo?: unknown; b64?: unknown }): Blob | null {
  if (typeof d.subida !== 'string' || !/^[\w-]{8,40}$/.test(d.subida) || typeof d.b64 !== 'string') throw new Error('Archivo no válido');
  for (const [k, x] of trozos) if (Date.now() - x.visto > 600_000) trozos.delete(k);
  const clave = `${de}|${d.subida}`, x = trozos.get(clave) ?? { datos: [], tam: 0, visto: 0 };
  if (d.n !== x.datos.length || (!trozos.has(clave) && trozos.size >= 4)) throw new Error('El archivo no llegó entero: súbelo otra vez');
  const b = Buffer.from(d.b64, 'base64'); x.datos.push(b); x.tam += b.length; x.visto = Date.now(); trozos.set(clave, x);
  if (x.tam > MAX) { trozos.delete(clave); throw new Error('El archivo pesa más de 25 MB. Súbelo desde tu ordenador'); }
  if (d.ultimo !== true) return null;
  trozos.delete(clave);
  return new Blob(x.datos as BlobPart[]);
}

/** Un audio de este PC en pequeño, para escucharlo en el celular. */
export const enPequeno = (archivo: string, calidad: string, segundos?: number): Promise<Buffer> => new Promise((ok, mal) => execFile('ffmpeg',
  ['-v', 'error', '-nostdin', '-i', path.resolve(archivo), '-map', '0:a:0', ...(segundos ? ['-t', String(segundos)] : []), '-ac', '1', '-b:a', calidad, '-f', 'mp3', '-'],
  { encoding: 'buffer', maxBuffer: 2e6, windowsHide: true, timeout: 20_000 }, (e, s) => (e ? mal(new Error('No se puede escuchar ese sonido')) : ok(s))));
