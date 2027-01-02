// El editor desde el celular: lo que no cabe en una consulta normal. El vídeo y los sonidos del editor suben a la web (duran un
// día y no salen en sus listas), lo que se elige en el celular llega a trozos y los sonidos se escuchan en una muestra corta.
import fs from 'node:fs';
import { db } from '../db.js';
import * as edicion from '../proyectos/edicion.js';
import * as motor from '../proyectos/motor.js';
import { enPequeno, reunir } from './tareas.js';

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

/** Una imagen o un sonido elegidos en el celular, a trozos y en orden. El último lo guarda como si se hubiera subido desde aquí. */
export async function trozo(proyecto: string, d: { subida?: unknown; n?: unknown; ultimo?: unknown; tipo?: unknown; nombre?: unknown; b64?: unknown }): Promise<object> {
  if (typeof d.nombre !== 'string' || !['sonidos', 'imagenes'].includes(String(d.tipo))) throw new Error('Archivo no válido');
  const b = reunir(proyecto, d);
  if (!b) return { ok: true };
  const cuerpo = b.stream() as ReadableStream<Uint8Array>;
  return d.tipo === 'sonidos' ? edicion.subirSonido(proyecto, d.nombre, cuerpo) : edicion.subirImagen(proyecto, d.nombre, cuerpo);
}

/** Los primeros segundos de un sonido, en pequeño. */
export function muestra(proyecto: string, id: string): Promise<Buffer> {
  const f = edicion.archivoSonido(proyecto, id);
  if (!f) throw new Error('No existe el sonido');
  return enPequeno(f, '64k', 25);
}
