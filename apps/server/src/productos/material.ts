// El material de cada producto: documentos, notas, imágenes y vídeos de YouTube. Se guarda en datos/productos/<id>/.
// De los documentos y los vídeos solo se queda el texto; de las imágenes, el original y una copia ligera para la IA.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DATOS_DIR } from '../config.js';
import { db } from '../db.js';
import { ahora, ejecutar } from '../util.js';
import { producto, usaImagen } from './almacen.js';
import { EXT_DOCUMENTO, idDeVideo, leerDocumento, leerVideo, palabras, type Leido } from './leer.js';

export interface Material { id: string; tipo: 'documento' | 'nota' | 'imagen' | 'video'; nombre: string; detalle: string; aviso: string | null; /** Letras de texto que aporta. */ letras: number; /** Extensión del original, en las imágenes. */ ext: string; enlace: string | null; creado: string }

db.exec('CREATE TABLE IF NOT EXISTS productos_material (id TEXT PRIMARY KEY, producto_id TEXT NOT NULL, datos TEXT NOT NULL)');
const EXT_IMAGEN = /^\.(jpe?g|png|webp)$/;
const MAX = 40, MAX_MB = 60, MAX_LETRAS = 1_500_000, MAX_NOTA = 100_000;

export const carpetaDe = (producto: string) => path.join(DATOS_DIR, 'productos', producto);
export const rutaTexto = (producto: string, m: Pick<Material, 'id'>) => path.join(carpetaDe(producto), `${m.id}.txt`);
export const rutaVista = (producto: string, m: Pick<Material, 'id'>) => path.join(carpetaDe(producto), `${m.id}-vista.jpg`);
export const rutaOriginal = (producto: string, m: Pick<Material, 'id' | 'ext'>) => path.join(carpetaDe(producto), `${m.id}${m.ext}`);

export const materiales = (producto: string) => (db.prepare('SELECT datos FROM productos_material WHERE producto_id = ? ORDER BY rowid').all(producto) as { datos: string }[]).map((f) => JSON.parse(f.datos) as Material);
export function material(producto: string, id: string): Material {
  const m = materiales(producto).find((x) => x.id === id);
  if (!m) throw new Error('Ese material ya no está');
  return m;
}
const anotar = (producto: string, m: Material) => { db.prepare('INSERT INTO productos_material (id, producto_id, datos) VALUES (?, ?, ?)').run(m.id, producto, JSON.stringify(m)); return m; };
const nuevoId = () => `m_${crypto.randomUUID().slice(0, 8)}`;

/** El producto existe y le cabe algo más. */
function comprobar(id: string) {
  producto(id);
  if (materiales(id).length >= MAX) throw new Error(`Cada producto admite hasta ${MAX} materiales: quita alguno antes`);
}
function guardarTexto(id: string, tipo: Material['tipo'], nombre: string, l: Leido, enlace: string | null = null): Material {
  comprobar(id); // Leer puede tardar: el producto pudo borrarse mientras tanto.
  const largo = l.texto.length > MAX_LETRAS, texto = largo ? l.texto.slice(0, MAX_LETRAS) : l.texto;
  const m: Material = { id: nuevoId(), tipo, nombre, detalle: l.detalle, aviso: largo ? 'Es larguísimo: solo se ha guardado el principio.' : l.aviso ?? null, letras: texto.length, ext: '', enlace, creado: ahora() };
  fs.mkdirSync(carpetaDe(id), { recursive: true });
  fs.writeFileSync(rutaTexto(id, m), texto, 'utf8');
  return anotar(id, m);
}

/** Recibe un documento o una imagen. */
export async function subir(id: string, nombreArchivo: string, cuerpo: ReadableStream<Uint8Array>): Promise<Material> {
  comprobar(id);
  const base = path.basename(nombreArchivo.replaceAll('\\', '/')).trim(), ext = path.extname(base).toLowerCase(), nombre = base.slice(-150);
  if (ext === '.doc') throw new Error(`«${nombre}» es un Word antiguo: guárdalo como .docx o PDF y súbelo`);
  if (!EXT_DOCUMENTO.test(ext) && !EXT_IMAGEN.test(ext)) throw new Error(`«${nombre}» no se puede leer: usa PDF, Word (.docx), texto (.txt, .md, .csv) o imágenes JPG, PNG o WebP`);
  fs.mkdirSync(carpetaDe(id), { recursive: true });
  const llega = path.join(carpetaDe(id), `llega-${crypto.randomUUID()}${ext}`);
  try {
    let tam = 0;
    await pipeline(Readable.fromWeb(cuerpo as any), async function* (trozos: AsyncIterable<Buffer>) {
      for await (const t of trozos) { if ((tam += t.length) > MAX_MB * 1e6) throw new Error(`«${nombre}» pasa de ${MAX_MB} MB`); yield t; }
    }, fs.createWriteStream(llega));
    if (!tam) throw new Error(`«${nombre}» está vacío`);
    if (EXT_DOCUMENTO.test(ext)) return guardarTexto(id, 'documento', nombre, await leerDocumento(llega, ext).catch((e) => { throw new Error(`«${nombre}»: ${(e as Error).message}`); }));
    const m: Material = { id: nuevoId(), tipo: 'imagen', nombre, detalle: '', aviso: null, letras: 0, ext, enlace: null, creado: ahora() }, vista = rutaVista(id, m);
    const r = await ejecutar('ffmpeg', ['-y', '-v', 'error', '-i', llega, '-frames:v', '1', '-vf', "scale='min(1200,iw)':'min(1200,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-pix_fmt', 'yuvj420p', '-q:v', '4', vista], { timeoutMs: 60_000 });
    const medida = r.codigo === 0 ? await ejecutar('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', llega], { timeoutMs: 30_000 }) : r;
    try {
      if (medida.codigo !== 0) throw new Error(`«${nombre}» no se pudo abrir como imagen`);
      comprobar(id);
      m.detalle = medida.salida.trim().split(/\r?\n/)[0].replace(/,$/, '').replace(',', '×');
      fs.renameSync(llega, rutaOriginal(id, m));
      return anotar(id, m);
    } catch (e) { fs.rmSync(vista, { force: true }); throw e; }
  } finally { fs.rmSync(llega, { force: true }); }
}

export function anadirNota(id: string, q: { nombre?: unknown; texto?: unknown }): Material {
  comprobar(id);
  const texto = typeof q.texto === 'string' ? q.texto.trim() : '';
  if (!texto) throw new Error('Pega o escribe el texto');
  if (texto.length > MAX_NOTA) throw new Error(`El texto pasa de ${MAX_NOTA.toLocaleString('es')} letras: guárdalo en un archivo .txt y súbelo`);
  const nombre = (typeof q.nombre === 'string' && q.nombre.trim().slice(0, 120)) || `${texto.split('\n')[0].slice(0, 60)}`;
  return guardarTexto(id, 'nota', nombre, { texto, detalle: `Nota, ${palabras(texto)}` });
}

export async function anadirVideo(id: string, enlace: unknown): Promise<Material> {
  comprobar(id);
  const video = typeof enlace === 'string' ? idDeVideo(enlace) : null;
  if (!video) throw new Error('Pega el enlace de un vídeo de YouTube');
  const url = `https://www.youtube.com/watch?v=${video}`;
  if (materiales(id).some((m) => m.enlace === url)) throw new Error('Ese vídeo ya está en el material');
  const dir = path.join(carpetaDe(id), `video-${crypto.randomUUID()}`);
  fs.mkdirSync(dir, { recursive: true });
  try {
    const v = await leerVideo(video, dir);
    return guardarTexto(id, 'video', v.titulo.slice(0, 150), v, url);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export function quitar(id: string, cual: string) {
  const m = material(id, cual), capitulo = usaImagen(id, cual);
  if (capitulo) throw new Error(`Esa imagen está en el capítulo «${capitulo.titulo}»: quítala antes de ahí`);
  db.prepare('DELETE FROM productos_material WHERE id = ? AND producto_id = ?').run(cual, id);
  for (const f of [rutaTexto(id, m), rutaVista(id, m), ...(m.ext ? [rutaOriginal(id, m)] : [])]) fs.rmSync(f, { force: true });
}
export function borrarTodo(id: string) {
  db.prepare('DELETE FROM productos_material WHERE producto_id = ?').run(id);
  fs.rmSync(carpetaDe(id), { recursive: true, force: true, maxRetries: 5 });
}
/** Devuelve el id de cada copia por el de su original. */
export function copiar(de: string, a: string) {
  const ids = new Map<string, string>();
  fs.mkdirSync(carpetaDe(a), { recursive: true });
  for (const m of materiales(de)) {
    const n = { ...m, id: nuevoId() };
    for (const ruta of [rutaTexto, rutaVista, ...(m.ext ? [rutaOriginal] : [])]) if (fs.existsSync(ruta(de, m))) fs.copyFileSync(ruta(de, m), ruta(a, n));
    anotar(a, n); ids.set(m.id, n.id);
  }
  return ids;
}
