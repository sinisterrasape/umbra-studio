// Lo que un vídeo terminado aporta a su publicación: archivo, textos y subtítulos por idioma y miniaturas propuestas.
// No depende del estilo, sino de cómo lo deja en la entrega: «metadatos.txt» y .srt por carpeta de idioma (biblioteca y
// Stickman), «metadatos_<código>.txt» (100 vs 100 y Animatomía) o un único out/metadatos.txt en Markdown.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATOS_DIR } from '../config.js';
import { estilo } from '../estilos/cargador.js';
import * as motor from '../proyectos/motor.js';
import { IDIOMAS, idioma, leerOpciones } from '../proyectos/opciones.js';
import { ejecutar } from '../util.js';

export type Formato = 'largo' | 'short';
export interface Textos { titulo: string; descripcion: string; etiquetas: string[] }
export interface IdiomaMaterial { codigo: string; nombre: string; textos: Textos | null; srt: string | null }
export interface Material {
  formato: Formato; video: string; tam: number; fecha: number; segundos: number; vertical: boolean; hablado: boolean;
  /** El primero es el del vídeo. */
  idiomas: IdiomaMaterial[];
  /** Hay audios doblados en la entrega. */
  doblajes: boolean;
}
export const CARPETA = path.join(DATOS_DIR, 'publisher');

/** Archivos de texto de un ZIP, por nombre. */
export function textosDeZip(ruta: string): Map<string, string> {
  const fd = fs.openSync(ruta, 'r');
  const leer = (pos: number, n: number) => { const b = Buffer.alloc(n); return b.subarray(0, fs.readSync(fd, b, 0, n, pos)); };
  try {
    const tam = fs.fstatSync(fd).size, desde = Math.max(0, tam - 65_557), cola = leer(desde, tam - desde), fin = cola.lastIndexOf(Buffer.from('PK\x05\x06'));
    if (fin < 0) throw new Error('La entrega (ZIP) está dañada');
    const indice = leer(cola.readUInt32LE(fin + 16), cola.readUInt32LE(fin + 12)), r = new Map<string, string>();
    for (let p = 0; p + 46 <= indice.length && indice.readUInt32LE(p) === 0x02014b50;) {
      const largo = indice.readUInt16LE(p + 28), nombre = indice.toString('utf8', p + 46, p + 46 + largo).replaceAll('\\', '/');
      if (/\.(txt|srt)$/i.test(nombre) && indice.readUInt32LE(p + 24) < 20_000_000) {
        const pos = indice.readUInt32LE(p + 42), cab = leer(pos, 30), datos = leer(pos + 30 + cab.readUInt16LE(26) + cab.readUInt16LE(28), indice.readUInt32LE(p + 20));
        r.set(nombre, (indice.readUInt16LE(p + 10) ? zlib.inflateRawSync(datos) : datos).toString('utf8').replace(/^\ufeff/, '').replace(/\r\n/g, '\n'));
      }
      p += 46 + largo + indice.readUInt16LE(p + 30) + indice.readUInt16LE(p + 32);
    }
    return r;
  } finally { fs.closeSync(fd); }
}

const lista = (s: string) => s.split(/[,\n]/).map((x) => x.replace(/^[\s*-]+/, '').trim()).filter(Boolean);
/** Los textos de un archivo de metadatos: «TÍTULO», «=== TITLE / TÍTULO ===», «# Título» o «# El título en sí». */
export function leerTextos(txt: string): Textos | null {
  const partes: Record<string, string[]> = {};
  let en = '';
  for (const l of txt.split('\n')) {
    const cab = l.match(/^===\s*(.+?)\s*===$/)?.[1] ?? l.match(/^#+\s+(.+)$/)?.[1] ?? (/^(TÍTULO|DESCRIPCIÓN|ETIQUETAS)$/.test(l) ? l : null);
    if (cab === null) { (partes[en] ??= []).push(l); continue; }
    const suelto = l.startsWith('# ') && !partes.titulo && !/^(title|título|titulo)$/i.test(cab);
    if (suelto) { partes.titulo = [cab.replace(/^t[ií]tulo:\s*/i, '')]; en = 'otros'; continue; }
    en = /ALTERNATIV/i.test(cab) ? 'otros' : /^(title|título|titulo)/i.test(cab) ? 'titulo' : /^(descrip)/i.test(cab) ? 'descripcion' : /^(tags|etiquetas)/i.test(cab) ? 'etiquetas' : /^(créditos|música)/i.test(cab) ? 'creditos' : 'otros';
    if (en === 'creditos') (partes.creditos ??= []).push('', cab);
  }
  const de = (k: string) => (partes[k] ?? []).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const titulo = de('titulo').split('\n')[0].replace(/\*\*/g, '').trim();
  return titulo ? { titulo, descripcion: [de('descripcion'), de('creditos')].filter(Boolean).join('\n\n'), etiquetas: lista(de('etiquetas')) } : null;
}
/** metadatos_shorts.txt: un bloque por idioma, «===== ES · 02_Espanol =====». */
function leerShorts(txt: string): Map<string, Textos> {
  const r = new Map<string, Textos>(), trozos = txt.split(/^===== (\w+) · .*=====$/m);
  for (let i = 1; i < trozos.length; i += 2) {
    const m = trozos[i + 1].match(/Título: (.+)\nDescripción:\n([\s\S]*?)(?:\nComentario fijado:|$)/);
    if (m) r.set(trozos[i].toLowerCase(), { titulo: m[1].trim(), descripcion: m[2].trim(), etiquetas: [] });
  }
  return r;
}

/** Vídeos finales de un proyecto terminado. */
export function videosDe(p: motor.Proyecto): { formato: Formato; ruta: string }[] {
  const e = estilo(p.estilo), ultima = motor.fases(p.id).at(-1);
  if (p.estado !== 'terminado' || !e || !ultima) return [];
  return motor.entregablesDe(e.fases[ultima.nombre], leerOpciones(p.opciones)).filter((r) => /\.mp4$/i.test(r)).flatMap((r) => {
    const ruta = motor.rutaSegura(p, r);
    return ruta ? [{ formato: /short/i.test(path.basename(r)) ? 'short' as const : 'largo' as const, ruta }] : [];
  });
}

export async function material(id: string, formato: string): Promise<Material> {
  const p = motor.proyecto(id), v = p && videosDe(p).find((x) => x.formato === formato);
  if (!p || !v) throw new Error('Ese vídeo no está terminado o ya no está en este equipo');
  const o = leerOpciones(p.opciones), hablado = estilo(p.estilo)?.narrador !== false;
  const r = await ejecutar('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', v.ruta], { timeoutMs: 30_000 });
  let medidas: { streams?: { width: number; height: number }[]; format?: { duration: string } } = {};
  try { medidas = JSON.parse(r.salida); } catch { /* se dice abajo */ }
  const s = medidas.streams?.[0];
  if (!s) throw new Error('No se pudo leer el vídeo final');

  const textos = new Map<string, Textos>(), srt = new Map<string, string>();
  const poner = (c: string, t: Textos | null) => { if (t && idioma(c)) textos.set(c, t); };
  const zip = motor.rutaSegura(p, 'out/Entrega_Final.zip'), suelto = motor.rutaSegura(p, 'out/metadatos.txt');
  // Sin narrador, el idioma de los textos es una opción del estilo.
  const principal = hablado ? o.idioma : String(o.estilo?.idioma ?? o.idioma);
  if (suelto) poner(principal, leerTextos(fs.readFileSync(suelto, 'utf8').replace(/\r\n/g, '\n')));
  if (zip) {
    const short = formato === 'short';
    let deShorts = new Map<string, Textos>();
    for (const [nombre, txt] of textosDeZip(zip)) {
      const base = path.posix.basename(nombre), carpeta = IDIOMAS.find((i) => i.carpeta === path.posix.basename(path.posix.dirname(nombre)))?.codigo;
      if (base === 'metadatos_shorts.txt') { deShorts = leerShorts(txt); continue; }
      const meta = base.match(/^metadatos_(\w+)\.txt$/)?.[1] ?? (base === 'metadatos.txt' ? carpeta : undefined);
      if (meta) poner(meta, leerTextos(txt));
      const sub = base.match(short ? /^subtitulos_short_([a-z]{2})\.srt$/ : /^subtitulos_([a-z]{2})\.srt$/)?.[1] ?? (base === (short ? 'short.srt' : 'video.srt') ? carpeta : undefined);
      if (sub && idioma(sub) && txt.trim()) srt.set(sub, txt);
    }
    if (short) for (const [c, t] of deShorts) poner(c, { ...t, etiquetas: textos.get(c)?.etiquetas ?? [] });
  }
  const st = fs.statSync(v.ruta), orden = [principal, ...IDIOMAS.map((i) => i.codigo).filter((c) => c !== principal && (textos.has(c) || srt.has(c)))];
  return {
    formato: v.formato, video: v.ruta, tam: st.size, fecha: Math.floor(st.mtimeMs), segundos: Number(medidas.format?.duration ?? 0), vertical: s.height >= s.width, hablado,
    idiomas: orden.map((c) => ({ codigo: c, nombre: idioma(c)?.nombre ?? c, textos: textos.get(c) ?? (c === principal ? { titulo: p.titulo, descripcion: '', etiquetas: [] } : null), srt: srt.get(c) ?? null })),
    doblajes: Object.values(o.extras).some((x) => (formato === 'short' ? x.vertical : x.horizontal)),
  };
}

// ---- Miniaturas
const rutaMini = (id: string, formato: string, cual: string) => path.join(CARPETA, 'miniaturas', `${id}-${formato}-${cual}.jpg`);
/** YouTube admite JPG y PNG; se deja siempre en JPG y de tamaño razonable. */
const aJpg = (entrada: string[], salida: string) => ejecutar('ffmpeg', ['-y', '-v', 'error', ...entrada, '-frames:v', '1', '-vf', "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2", '-pix_fmt', 'yuvj420p', '-q:v', '3', '-f', 'mjpeg', salida], { timeoutMs: 60_000 });

/** Miniaturas para elegir: la del estilo, si la hay, tres fotogramas y la que haya subido la persona. */
export async function miniaturas(id: string, m: Material): Promise<string[]> {
  fs.mkdirSync(path.join(CARPETA, 'miniaturas'), { recursive: true });
  const p = motor.proyecto(id)!, propia = m.formato === 'largo' ? motor.rutaSegura(p, 'out/miniatura.jpg') : null;
  const hacer: [string, string[]][] = [...(propia ? [['estilo', ['-i', propia]] as [string, string[]]] : []), ...[0.12, 0.5, 0.8].map((x, i) => [`f${i + 1}`, ['-ss', (m.segundos * x).toFixed(2), '-i', m.video]] as [string, string[]])];
  await Promise.all(hacer.map(async ([cual, entrada]) => {
    const f = rutaMini(id, m.formato, cual);
    if (!fs.existsSync(f) || fs.statSync(f).mtimeMs < m.fecha) await aJpg(entrada, f);
  }));
  return [...hacer.map(([c]) => c), 'propia'].filter((c) => miniatura(id, m.formato, c));
}
export function miniatura(id: string, formato: string, cual: string): string | null {
  if (!motor.proyecto(id) || !['largo', 'short'].includes(formato) || !['estilo', 'f1', 'f2', 'f3', 'propia'].includes(cual)) return null;
  const f = rutaMini(id, formato, cual);
  return fs.existsSync(f) && fs.statSync(f).size ? f : null;
}
export async function guardarMiniatura(id: string, formato: string, datos: Buffer) {
  if (!motor.proyecto(id) || !['largo', 'short'].includes(formato)) throw new Error('No existe ese vídeo');
  // Solo imágenes de verdad: por su firma, no por su nombre.
  if (!(datos.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || datos.subarray(1, 4).toString() === 'PNG' || datos.subarray(8, 12).toString() === 'WEBP')) throw new Error('Usa una imagen JPG, PNG o WebP');
  const f = rutaMini(id, formato, 'propia'), tmp = `${f}.subida`;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(tmp, datos);
  try { if ((await aJpg(['-i', tmp], `${f}.nueva`)).codigo !== 0) throw new Error('No se pudo leer la imagen'); fs.renameSync(`${f}.nueva`, f); } finally { fs.rmSync(tmp, { force: true }); fs.rmSync(`${f}.nueva`, { force: true }); }
}
/** Al borrar un proyecto. */
export function borrarMiniaturas(id: string) {
  const d = path.join(CARPETA, 'miniaturas');
  if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) if (/-(largo|short)-\w+\.jpg$/.test(f) && f.replace(/-(largo|short)-\w+\.jpg$/, '') === id) fs.rmSync(path.join(d, f), { force: true });
}
