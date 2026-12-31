// Voces clonadas del usuario: datos/voces/clones/<id>/ (fuera de git) con ref.wav, ficha.json y lo que ya ha dicho.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { ahora } from '../util.js';
import { pedir } from './motor.js';

const DIR = path.join(DATOS_DIR, 'voces', 'clones');
const MAX_SUBIDA = 80_000_000;
export const MAX_TEXTO = 1000;

export interface Clon {
  id: string; nombre: string; genero: 'hombre' | 'mujer'; idioma: string; texto: string; creado: string;
  duracion: number; usado: number; limpieza: number; avisos: string[];
  /** false = grabada pero aún sin nombre ni permiso: no se puede usar */
  guardado: boolean;
}
export interface Dicho { ruta: string; archivo: string; duracion: number; palabras: [number, number, string][] }

export const esClon = (id: string) => /^clon-[0-9a-f]{12}$/.test(id);
const carpeta = (id: string) => {
  if (!esClon(id)) throw new Error('Voz no válida');
  return path.join(DIR, id);
};
const escribir = (c: Clon) => fs.writeFileSync(path.join(carpeta(c.id), 'ficha.json'), JSON.stringify(c, null, 1), 'utf8');

export function clon(id: string): Clon | undefined {
  if (!esClon(id)) return undefined;
  try { return JSON.parse(fs.readFileSync(path.join(DIR, id, 'ficha.json'), 'utf8')); } catch { return undefined; }
}
const todos = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR) : []).map(clon).filter((c): c is Clon => !!c);
export const clones = () => todos().filter((c) => c.guardado).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Recibe una grabación, la revisa y la deja en espera de nombre y permiso. La grabación completa no se guarda. */
export async function grabar(cuerpo: ReadableStream): Promise<Clon> {
  const id = `clon-${randomBytes(6).toString('hex')}`;
  const dir = carpeta(id);
  fs.mkdirSync(dir, { recursive: true });
  const original = path.join(dir, 'original');
  try {
    let bytes = 0;
    await pipeline(Readable.fromWeb(cuerpo as any), async function* (trozos) {
      for await (const t of trozos) {
        if ((bytes += t.length) > MAX_SUBIDA) throw new Error('El archivo pasa de 80 MB');
        yield t;
      }
    }, fs.createWriteStream(original));
    const r = await pedir<Pick<Clon, 'texto' | 'idioma' | 'usado' | 'duracion' | 'limpieza' | 'avisos'>>({ op: 'referencia', entrada: original, carpeta: dir });
    const c: Clon = { id, nombre: '', genero: 'hombre', creado: ahora(), guardado: false, texto: r.texto, idioma: r.idioma, usado: r.usado, duracion: r.duracion, limpieza: r.limpieza, avisos: r.avisos };
    escribir(c);
    // Las grabaciones que se quedaron sin guardar no se acumulan.
    for (const x of todos()) if (!x.guardado && x.id !== id && Date.now() - Date.parse(x.creado) > 3600_000) fs.rmSync(carpeta(x.id), { recursive: true, force: true });
    return c;
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw e;
  } finally { fs.rmSync(original, { force: true }); }
}

export function guardar(id: string, d: { nombre?: string; genero?: string; permiso?: boolean }): Clon {
  const c = clon(id);
  if (!c) throw new Error('Esa grabación ya no existe: repítela');
  const nombre = String(d.nombre ?? '').trim().slice(0, 40);
  if (!nombre) throw new Error('Ponle un nombre a la voz');
  if (d.genero !== 'hombre' && d.genero !== 'mujer') throw new Error('Elige si la voz es masculina o femenina');
  if (d.permiso !== true) throw new Error('Confirma que la voz es tuya o que tienes permiso de su dueño');
  const nuevo: Clon = { ...c, nombre, genero: d.genero, guardado: true };
  escribir(nuevo);
  return nuevo;
}

export function borrar(id: string) {
  const c = clon(id);
  if (!c) throw new Error('Esa voz ya no existe');
  const usan = (db.prepare('SELECT titulo, opciones FROM proyectos').all() as { titulo: string; opciones: string | null }[]).filter((p) => p.opciones?.includes(`"${id}"`));
  if (usan.length) throw new Error(`La usan estos proyectos: ${usan.map((p) => `«${p.titulo}»`).join(', ')}. Cambia su voz o bórralos antes.`);
  fs.rmSync(carpeta(id), { recursive: true, force: true });
}

/** La voz clonada dice un texto. Lo ya dicho sale de la caché. */
export async function decir(id: string, texto: string, idioma: string): Promise<Dicho> {
  const c = clon(id);
  if (!c?.guardado) throw new Error('Esa voz clonada no existe');
  const t = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (!t) throw new Error('Escribe lo que debe decir la voz');
  if (t.length > MAX_TEXTO) throw new Error(`El texto pasa de ${MAX_TEXTO} letras: divídelo`);
  const archivo = `${createHash('sha1').update(`1|${idioma}|${t}`).digest('hex').slice(0, 16)}.wav`;
  const ruta = path.join(carpeta(id), archivo);
  const ficha = ruta.replace(/wav$/, 'json');
  if (!fs.existsSync(ficha)) {
    const r = await pedir<{ duracion: number; fiel: number; palabras: Dicho['palabras'] }>({ op: 'decir', ref: path.join(carpeta(id), 'ref.wav'), ref_texto: c.texto, texto: t, idioma, salida: ruta });
    fs.writeFileSync(ficha, JSON.stringify({ duracion: r.duracion, fiel: r.fiel, palabras: r.palabras }), 'utf8');
  }
  return { ruta, archivo, ...JSON.parse(fs.readFileSync(ficha, 'utf8')) };
}

export function audioDe(id: string, archivo: string): string | null {
  const f = path.join(carpeta(id), archivo);
  return /^(ref|[0-9a-f]{16})\.wav$/.test(archivo) && fs.existsSync(f) ? f : null;
}
