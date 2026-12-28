// El editor desde el celular: lo que no cabe en una consulta normal. El vídeo y los sonidos del editor suben a la web (duran un
// día y no salen en sus listas), lo que se elige en el celular llega a trozos y los sonidos se escuchan en una muestra corta.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../db.js';
import * as edicion from '../proyectos/edicion.js';
import * as motor from '../proyectos/motor.js';

export interface Envio { solicitud: string; ruta: string; archivo: string; tam: number; dias: number }
const MEDIO = /^(out\/edicion\/(horizontal|vertical)\/(imagen\.mp4|antes\.mp4|sonido\.m4a|voz\.m4a)|edicion\/imagenes\/[\w-]+\.(jpg|jpeg|png|webp))$/;
const subiendo = new Map<string, Promise<unknown>>();

/** Sube uno de los archivos que usa el editor. Contesta aunque no haya terminado: el celular vuelve a preguntar. */
export async function medio(proyecto: string, d: { ruta?: unknown; v?: unknown }, enviar: (e: Envio) => Promise<unknown>): Promise<object> {
  const p = motor.proyecto(proyecto), ruta = String(d.ruta), v = Number(d.v);
  if (!p || !MEDIO.test(ruta) || !Number.isSafeInteger(v)) throw new Error('Ese archivo no es del editor');
  const s = db.prepare('SELECT solicitud FROM nube_solicitudes WHERE proyecto = ? ORDER BY rowid DESC').get(p.id) as { solicitud: string } | undefined;
  if (!s) throw new Error('Abre primero el vídeo desde Proyectos');
  const archivo = motor.rutaSegura(p, ruta);
  if (!archivo) throw new Error('Ese archivo ya no está en el ordenador');
  const x = fs.statSync(archivo), clave = `editor/${p.id}/${v}/${ruta}`;
  if (v && Math.round(x.mtimeMs) !== v) throw new Error('El vídeo acaba de cambiar');
  let t = subiendo.get(clave);
  if (!t) { t = enviar({ solicitud: s.solicitud, ruta: clave, archivo, tam: x.size, dias: 1 }).finally(() => subiendo.delete(clave)); t.catch(() => {}); subiendo.set(clave, t); }
  const listo = await Promise.race([t.then(() => true), new Promise<boolean>((ok) => setTimeout(() => ok(false), 12_000).unref())]);
  return { listo };
}

const MAX = 25e6, trozos = new Map<string, { datos: Buffer[]; tam: number; visto: number }>();
/** Una imagen o un sonido elegidos en el celular, a trozos y en orden. El último lo guarda como si se hubiera subido desde aquí. */
export async function trozo(proyecto: string, d: { subida?: unknown; n?: unknown; ultimo?: unknown; tipo?: unknown; nombre?: unknown; b64?: unknown }): Promise<object> {
  if (typeof d.subida !== 'string' || !/^[\w-]{8,40}$/.test(d.subida) || typeof d.b64 !== 'string' || typeof d.nombre !== 'string' || !['sonidos', 'imagenes'].includes(String(d.tipo))) throw new Error('Archivo no válido');
  for (const [k, x] of trozos) if (Date.now() - x.visto > 600_000) trozos.delete(k);
  const clave = `${proyecto}|${d.subida}`, x = trozos.get(clave) ?? { datos: [], tam: 0, visto: 0 };
  if (d.n !== x.datos.length || (!trozos.has(clave) && trozos.size >= 4)) throw new Error('El archivo no llegó entero: súbelo otra vez');
  const b = Buffer.from(d.b64, 'base64'); x.datos.push(b); x.tam += b.length; x.visto = Date.now(); trozos.set(clave, x);
  if (x.tam > MAX) { trozos.delete(clave); throw new Error('El archivo pesa más de 25 MB. Súbelo desde tu ordenador'); }
  if (d.ultimo !== true) return { ok: true };
  trozos.delete(clave);
  const cuerpo = new Blob(x.datos as BlobPart[]).stream() as ReadableStream<Uint8Array>;
  return d.tipo === 'sonidos' ? edicion.subirSonido(proyecto, d.nombre, cuerpo) : edicion.subirImagen(proyecto, d.nombre, cuerpo);
}

/** Los primeros segundos de un sonido, en pequeño. */
export function muestra(proyecto: string, id: string): Promise<Buffer> {
  const f = edicion.archivoSonido(proyecto, id);
  if (!f) throw new Error('No existe el sonido');
  return new Promise((ok, mal) => execFile('ffmpeg', ['-v', 'error', '-nostdin', '-i', path.resolve(f), '-map', '0:a:0', '-t', '25', '-ac', '1', '-b:a', '64k', '-f', 'mp3', '-'], { encoding: 'buffer', maxBuffer: 2e6, windowsHide: true, timeout: 20_000 },
    (e, s) => (e ? mal(new Error('No se puede escuchar ese sonido')) : ok(s))));
}
