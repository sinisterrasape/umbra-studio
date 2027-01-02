// Lo que el celular pide y tarda más que una petición (clonar una voz, hacerle decir algo): se empieza, se contesta enseguida con
// un número y el celular pregunta por él. Y los archivos elegidos en el celular, que llegan a trozos y en orden.
import { execFile, spawn } from 'node:child_process';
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

export const IMAGEN = /^image\/(svg\+xml|png|jpeg|webp)$/;
/** Una imagen grande no cabe en una respuesta ni hace falta entera en un celular. */
export async function imagenLigera(datos: Buffer, tipo: string): Promise<{ datos: Buffer; tipo: string }> {
  if (datos.length < 500_000) return { datos, tipo };
  return new Promise((ok, mal) => {
    const h = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-frames:v', '1', '-vf', "scale='min(1200,iw)':-2", '-c:v', 'libwebp', '-quality', '82', '-f', 'webp', 'pipe:1'], { windowsHide: true, timeout: 20_000 }), t: Buffer[] = [];
    h.stdout.on('data', (d: Buffer) => t.push(d)); h.stdin.on('error', () => {}); h.on('error', () => mal(new Error('No se pudo preparar la imagen')));
    h.on('close', (c) => { const b = Buffer.concat(t); if (c === 0 && b.length && b.length < 1_300_000) ok({ datos: b, tipo: 'image/webp' }); else mal(new Error('No se pudo preparar la imagen')); });
    h.stdin.end(datos);
  });
}

const PARTE = 900_000, MAX_BAJADA = 150e6, bajadas = new Map<string, { datos: Buffer; nombre: string; visto: number }>();
/** Un archivo de este PC, a trozos, para guardarlo en el celular. */
export async function trozoDeBajada(ruta: string, n: number, pedir: (ruta: string) => Promise<Response>): Promise<object> {
  for (const [k, x] of bajadas) if (Date.now() - x.visto > 300_000) bajadas.delete(k);
  let x = bajadas.get(ruta);
  if (!x) {
    const r = await pedir(ruta);
    if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'No existe el archivo');
    if (bajadas.size >= 3) bajadas.delete(bajadas.keys().next().value!);
    x = { datos: Buffer.from(await r.arrayBuffer()), nombre: decodeURIComponent(r.headers.get('content-disposition')?.split("UTF-8''")[1] ?? 'archivo'), visto: 0 };
    if (x.datos.length > MAX_BAJADA) throw new Error('Pesa demasiado para el celular: descárgalo en tu ordenador');
    bajadas.set(ruta, x);
  }
  const partes = Math.max(1, Math.ceil(x.datos.length / PARTE));
  if (!Number.isInteger(n) || n < 0 || n >= partes) throw new Error('Archivo no válido');
  x.visto = Date.now();
  return { b64: x.datos.subarray(n * PARTE, (n + 1) * PARTE).toString('base64'), partes, nombre: x.nombre };
}
