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
import { laminaDe, LAMINAS, poseDe, type Lamina } from './laminas.js';
import { recortar } from './recortar.js';
import { CARACTERES, COLORES, COMPLEMENTOS, PEINADOS, type Ficha } from './rasgos.js';

/** Una imagen que ha dado la persona. Se guarda la original y una copia ligera, sobre blanco, para la IA. */
export interface Imagen { id: string; nombre: string; ext: string; ancho: number; alto: number }
export interface Personaje extends Ficha { id: string; revision: number; creado: string; actualizado: string; imagenes: Imagen[]; poses: Pose[] }
/** Un recorte de las láminas de Flow, sin fondo. «id»: «gestos-alegre». «v» cambia cada vez que se sube otro. */
export interface Pose { id: string; v: string; ancho: number; alto: number }

db.exec('CREATE TABLE IF NOT EXISTS casting (id TEXT PRIMARY KEY, datos TEXT NOT NULL, imagenes TEXT NOT NULL DEFAULT \'[]\', revision INTEGER NOT NULL DEFAULT 1, creado TEXT NOT NULL, actualizado TEXT NOT NULL)');
if (!(db.pragma('table_info(casting)') as { name: string }[]).some((c) => c.name === 'poses')) db.exec("ALTER TABLE casting ADD COLUMN poses TEXT NOT NULL DEFAULT '[]'");
const MAX_IMAGENES = 12, MAX_MB = 30, EXT = /^\.(jpe?g|png|webp)$/;
export const carpetaDe = (id: string) => path.join(DATOS_DIR, 'casting', id);

type Fila = { id: string; datos: string; imagenes: string; poses: string; revision: number; creado: string; actualizado: string };
const montar = ({ datos, imagenes, poses, ...f }: Fila): Personaje => ({ ...f, ...(JSON.parse(datos) as Ficha), imagenes: JSON.parse(imagenes), poses: JSON.parse(poses) });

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

function deNombre(archivo: string) {
  const nombre = path.basename(archivo.replaceAll('\\', '/')).trim().slice(-120), ext = path.extname(nombre).toLowerCase();
  if (!EXT.test(ext)) throw new Error(`«${nombre}» no se puede usar: tiene que ser JPG, PNG o WebP`);
  return { nombre, ext };
}
async function recibir(destino: string, nombre: string, cuerpo: ReadableStream<Uint8Array>) {
  let tam = 0;
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  await pipeline(Readable.fromWeb(cuerpo as any), async function* (trozos: AsyncIterable<Buffer>) {
    for await (const t of trozos) { if ((tam += t.length) > MAX_MB * 1e6) throw new Error(`«${nombre}» pasa de ${MAX_MB} MB`); yield t; }
  }, fs.createWriteStream(destino));
}
export async function subir(id: string, archivo: string, cuerpo: ReadableStream<Uint8Array>): Promise<void> {
  cabe(id);
  const { nombre, ext } = deNombre(archivo);
  const dir = carpetaDe(id), i: Imagen = { id: `i_${crypto.randomUUID().slice(0, 8)}`, nombre, ext, ancho: 0, alto: 0 }, destino = path.join(dir, `${i.id}${ext}`);
  try {
    await recibir(destino, nombre, cuerpo);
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

// ---- Las láminas de Flow, ya recortadas
const carpetaPoses = (id: string) => path.join(carpetaDe(id), 'poses');
const rutaPose = (id: string, p: Pose) => path.join(carpetaPoses(id), `${p.id}-${p.v}.png`);
export const pose = (id: string, cual: string) => { const p = personaje(id).poses.find((x) => x.id === cual); if (!p) throw new Error('Esa pose ya no está'); return rutaPose(id, p); };
/** Cambia unas poses por otras y borra los archivos que ya no se usan. Las quita por «id». */
function cambiarPoses(id: string, fuera: string[], nuevas: Pose[]) {
  const antes = personaje(id).poses, sobran = antes.filter((p) => fuera.includes(p.id));
  db.prepare('UPDATE casting SET poses = ?, actualizado = ? WHERE id = ?').run(JSON.stringify([...antes.filter((p) => !fuera.includes(p.id)), ...nuevas]), ahora(), id);
  for (const p of sobran) fs.rmSync(rutaPose(id, p), { force: true });
}
/** Recorta la lámina y guarda cada pose. Las casillas vacías no tocan lo que ya había. */
export async function subirLamina(id: string, cual: string, casilla: string | undefined, archivo: string, cuerpo: ReadableStream<Uint8Array>): Promise<{ puestas: number; faltan: string[]; limpio: boolean }> {
  personaje(id);
  const l: Lamina = laminaDe(cual, casilla), { nombre, ext } = deNombre(archivo), dir = path.join(carpetaDe(id), `recorte-${crypto.randomUUID().slice(0, 8)}`), origen = path.join(dir, `origen${ext}`);
  try {
    await recibir(origen, nombre, cuerpo);
    const { recortes, limpio } = await recortar(origen, l, dir);
    if (!recortes.length) throw new Error('No se ve ninguna figura en esa imagen. Comprueba que es la que te dio Flow con esta plantilla');
    personaje(id); // puede haberse borrado mientras tanto
    fs.mkdirSync(carpetaPoses(id), { recursive: true });
    const nuevas = recortes.map((r): Pose => { const p = { id: poseDe(l.id, r.casilla), v: crypto.randomUUID().slice(0, 8), ancho: r.ancho, alto: r.alto }; fs.renameSync(r.ruta, rutaPose(id, p)); return p; });
    cambiarPoses(id, nuevas.map((p) => p.id), nuevas);
    return { puestas: nuevas.length, faltan: l.casillas.filter(([c]) => !recortes.some((r) => r.casilla === c)).map(([, n]) => n), limpio };
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); }
}
export function quitarPose(id: string, cual: string) { pose(id, cual); cambiarPoses(id, [cual], []); }
/** Las poses que mejor enseñan cómo es, para la IA: todos los ángulos y una cara. */
export const posesClave = (p: Personaje) => LAMINAS[0].casillas.map(([c]) => poseDe('angulos', c)).concat('gestos-normal', 'gestos-alegre').flatMap((c) => p.poses.filter((x) => x.id === c).map((x) => rutaPose(p.id, x)));
