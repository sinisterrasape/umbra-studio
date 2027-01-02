// Casting: los personajes de cada persona. La ficha maestra vale para todos los estilos y no depende de ninguno.
// Todo se queda en este PC: las fichas, en la base; las imágenes, en datos/casting/<id>/.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { ahora, ejecutar } from '../util.js';
import { CARACTERES, COLORES, COMPLEMENTOS, PEINADOS, type Ficha } from './rasgos.js';

/** Una imagen que ha dado la persona. Se guarda la original y una copia ligera, sobre blanco, para la IA. */
export interface Imagen { id: string; nombre: string; ext: string; ancho: number; alto: number }
export interface Personaje extends Ficha { id: string; revision: number; creado: string; actualizado: string; imagenes: Imagen[] }

db.exec('CREATE TABLE IF NOT EXISTS casting (id TEXT PRIMARY KEY, datos TEXT NOT NULL, imagenes TEXT NOT NULL DEFAULT \'[]\', revision INTEGER NOT NULL DEFAULT 1, creado TEXT NOT NULL, actualizado TEXT NOT NULL)');
const MAX_IMAGENES = 12, MAX_MB = 30, EXT = /^\.(jpe?g|png|webp)$/;
export const carpetaDe = (id: string) => path.join(DATOS_DIR, 'casting', id);

type Fila = { id: string; datos: string; imagenes: string; revision: number; creado: string; actualizado: string };
const montar = ({ datos, imagenes, ...f }: Fila): Personaje => ({ ...f, ...(JSON.parse(datos) as Ficha), imagenes: JSON.parse(imagenes) });

export function limpiar(x: unknown): Ficha {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const texto = (campo: string, nombre: string, max: number) => {
    const v = o[campo] ?? '';
    if (typeof v !== 'string') throw new Error(`${nombre}: tiene que ser texto`);
    if (v.trim().length > max) throw new Error(`${nombre}: máximo ${max.toLocaleString('es')} caracteres`);
    return v.trim();
  };
  const uno = <T extends string>(campo: string, nombre: string, xs: readonly (readonly [T, string])[]): T => {
    const v = xs.find(([id]) => id === o[campo]);
    if (!v) throw new Error(`${nombre}: opción no válida`);
    return v[0];
  };
  const nombre = texto('nombre', 'Nombre', 60);
  if (!nombre) throw new Error('Ponle un nombre al personaje');
  const colores = (o.colores && typeof o.colores === 'object' ? o.colores : {}) as Record<string, unknown>;
  return {
    nombre, oficio: texto('oficio', 'Quién es', 120), peinado: uno('peinado', 'Peinado', PEINADOS), complemento: uno('complemento', 'Complemento', COMPLEMENTOS), caracter: uno('caracter', 'Carácter', CARACTERES),
    colores: Object.fromEntries(COLORES.map(([k, n]) => { const c = colores[k]; if (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`Color de ${n.toLowerCase()} no válido`); return [k, c.toLowerCase()]; })) as Ficha['colores'],
    rasgos: texto('rasgos', 'Cómo es, con detalle', 1500), siempre: texto('siempre', 'Lo que nunca cambia', 300),
  };
}

export const personajes = () => (db.prepare('SELECT * FROM casting ORDER BY actualizado DESC').all() as Fila[]).map(montar);
export function personaje(id: string): Personaje {
  const f = db.prepare('SELECT * FROM casting WHERE id = ?').get(id) as Fila | undefined;
  if (!f) throw new Error('Ese personaje ya no está');
  return montar(f);
}
export function crear(x: unknown): Personaje {
  const id = `cs_${crypto.randomUUID().slice(0, 8)}`, t = ahora();
  db.prepare('INSERT INTO casting (id, datos, creado, actualizado) VALUES (?, ?, ?, ?)').run(id, JSON.stringify(limpiar(x)), t, t);
  return personaje(id);
}
/** «revision» es la que tenía delante quien guarda: si otra ventana ha guardado después, no se pisa. */
export function guardar(id: string, x: unknown): Personaje {
  const f = limpiar(x);
  if ((x as { revision?: unknown }).revision !== personaje(id).revision) throw new Error('Este personaje se ha cambiado en otra ventana. Recarga la página para ver lo último.');
  return poner(id, f);
}
/** Guarda la ficha sin mirar quién la tenía delante: lo usa la IA, mientras la persona no puede escribir. */
export function poner(id: string, f: Ficha): Personaje {
  db.prepare('UPDATE casting SET datos = ?, revision = revision + 1, actualizado = ? WHERE id = ?').run(JSON.stringify(limpiar(f)), ahora(), id);
  return personaje(id);
}
export function borrar(id: string) {
  personaje(id);
  fs.rmSync(carpetaDe(id), { recursive: true, force: true, maxRetries: 3 });
  db.prepare('DELETE FROM casting WHERE id = ?').run(id);
}

// ---- Las imágenes
export const rutaVista = (id: string, i: Pick<Imagen, 'id'>) => path.join(carpetaDe(id), `${i.id}-vista.jpg`);
const anotar = (id: string, xs: Imagen[]) => db.prepare('UPDATE casting SET imagenes = ?, actualizado = ? WHERE id = ?').run(JSON.stringify(xs), ahora(), id);
const imagen = (id: string, cual: string) => { const i = personaje(id).imagenes.find((x) => x.id === cual); if (!i) throw new Error('Esa imagen ya no está'); return i; };
export const vista = (id: string, cual: string) => rutaVista(id, imagen(id, cual));
const cabe = (id: string) => { const p = personaje(id); if (p.imagenes.length >= MAX_IMAGENES) throw new Error(`Cada personaje admite hasta ${MAX_IMAGENES} imágenes: quita alguna antes`); return p; };

export async function subir(id: string, archivo: string, cuerpo: ReadableStream<Uint8Array>): Promise<void> {
  cabe(id);
  const nombre = path.basename(archivo.replaceAll('\\', '/')).trim().slice(-120), ext = path.extname(nombre).toLowerCase();
  if (!EXT.test(ext)) throw new Error(`«${nombre}» no se puede usar: tiene que ser JPG, PNG o WebP`);
  const dir = carpetaDe(id), i: Imagen = { id: `i_${crypto.randomUUID().slice(0, 8)}`, nombre, ext, ancho: 0, alto: 0 }, destino = path.join(dir, `${i.id}${ext}`);
  fs.mkdirSync(dir, { recursive: true });
  try {
    let tam = 0;
    await pipeline(Readable.fromWeb(cuerpo as any), async function* (trozos: AsyncIterable<Buffer>) {
      for await (const t of trozos) { if ((tam += t.length) > MAX_MB * 1e6) throw new Error(`«${nombre}» pasa de ${MAX_MB} MB`); yield t; }
    }, fs.createWriteStream(destino));
    const medida = await ejecutar('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', destino], { timeoutMs: 30_000 });
    [i.ancho, i.alto] = medida.salida.trim().split(/[\r\n]/)[0].split(',').map(Number);
    // Sobre blanco: los personajes recortados llegan sin fondo y en JPG saldrían sobre negro.
    const r = i.ancho > 0 && i.alto > 0 ? await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', destino, '-frames:v', '1', '-filter_complex', "[0:v]scale='min(1400,iw)':'min(1400,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=rgba,split[a][b];[b]drawbox=c=white:replace=1:t=fill[c];[c][a]overlay=format=auto,format=yuvj420p", '-q:v', '3', rutaVista(id, i)], { timeoutMs: 60_000 }) : null;
    if (r?.codigo !== 0) throw new Error(`«${nombre}» no se pudo abrir como imagen`);
    anotar(id, [...cabe(id).imagenes, i]);
  } catch (e) { for (const f of [destino, rutaVista(id, i)]) fs.rmSync(f, { force: true }); throw e; }
}
export function quitar(id: string, cual: string) {
  const i = imagen(id, cual);
  anotar(id, personaje(id).imagenes.filter((x) => x.id !== cual));
  for (const f of [path.join(carpetaDe(id), `${i.id}${i.ext}`), rutaVista(id, i)]) fs.rmSync(f, { force: true });
}
