import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { EXT_IMAGEN } from '../ingest/entrada.js';
import { encolar } from '../jobs/cola.js';
import type { ImagenesFase } from '../estilos/cargador.js';

/** Imagen que el usuario genera a mano (Google Flow…) y sube. La lista la escribe la fase; el estado sale de los archivos. */
export interface ImagenPedida {
  id: string; titulo: string; tipo: string; formato: string; uso: string; poses: string[]; prompt: string;
  referencias: { titulo: string; imagen?: string; archivo?: string }[];
  /** «cambiada» = hay una imagen subida, pero su prompt es otro desde entonces. */
  estado: 'falta' | 'lista' | 'cambiada';
  original: string | null; archivos: string[]; avisos: string[];
  /** Cuándo se preparó la que hay (ISO). */
  subida: string | null;
}
const MAX_BYTES = 40 * 1024 * 1024;
const leer = (f: string) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const rutaResultado = (cfg: ImagenesFase, trabajo: string, id: string) => path.join(trabajo, cfg.resultado.replaceAll('{imagen}', id));

/** Imágenes que pide la fase, con lo que ya se subió. null si la lista todavía no existe. */
export function imagenesDe(cfg: ImagenesFase | undefined, trabajo: string): ImagenPedida[] | null {
  const lista = cfg && leer(path.join(trabajo, cfg.lista))?.imagenes;
  if (!cfg || !Array.isArray(lista)) return null;
  const xs: ImagenPedida[] = lista.filter((x) => /^[\w-]+$/.test(x?.id ?? '')).map((x) => {
    const r = leer(rutaResultado(cfg, trabajo, x.id));
    const hay = !!r && [r.original, ...(r.archivos ?? [])].every((f: string) => fs.existsSync(path.join(trabajo, f)));
    const huella = crypto.createHash('sha1').update(x.prompt).digest('hex').slice(0, 12);
    return {
      id: x.id, titulo: x.titulo, tipo: x.tipo, formato: x.formato, uso: x.uso ?? '', poses: x.poses ?? [], prompt: x.prompt, referencias: x.referencias ?? [],
      estado: !hay ? 'falta' : r.huella === huella ? 'lista' : 'cambiada', original: hay ? r.original : null, archivos: hay ? r.archivos : [], avisos: hay ? r.avisos ?? [] : [],
      subida: hay ? fs.statSync(rutaResultado(cfg, trabajo, x.id)).mtime.toISOString() : null,
    };
  });
  // Una referencia a otra imagen de la lista es la que subió el usuario (si ya está).
  for (const x of xs) x.referencias = x.referencias.map((r) => { const o = r.imagen && xs.find((y) => y.id === r.imagen); return o ? { titulo: o.titulo, imagen: o.id, archivo: o.original ?? undefined } : r; });
  return xs;
}

/** Guarda la subida en un archivo temporal, con límite de tamaño. */
export async function recibirImagen(nombre: string, cuerpo: ReadableStream<Uint8Array>, carpeta: string): Promise<string> {
  const ext = path.extname(nombre).toLowerCase();
  if (!EXT_IMAGEN.test(ext)) throw new Error('Usa una imagen JPG, PNG o WebP');
  const { Readable, Transform } = await import('node:stream');
  const { pipeline } = await import('node:stream/promises');
  fs.mkdirSync(carpeta, { recursive: true });
  const destino = path.join(carpeta, `subida${ext}`);
  let total = 0;
  const limite = new Transform({ transform(t, _c, sigue) { total += t.length; sigue(total > MAX_BYTES ? new Error('La imagen pesa más de 40 MB') : null, t); } });
  await pipeline(Readable.fromWeb(cuerpo as any), limite, fs.createWriteStream(destino));
  if (!total) throw new Error('El archivo está vacío');
  return destino;
}

/** Revisa y prepara la imagen con el comando del estilo. Si no sirve, la anterior se queda como estaba. */
export async function prepararImagen(cfg: ImagenesFase, o: { imagen: string; archivo: string; trabajo: string; proyectoId: string; fase: string; logs: string }) {
  const comando = cfg.al_subir.replaceAll('{imagen}', o.imagen).replaceAll('{archivo}', `"${o.archivo}"`);
  const t = await encolar({ nombre: `imagen ${o.imagen}`, comando, cwd: o.trabajo, recurso: 'cpu', proyectoId: o.proyectoId, fase: o.fase, carpetaLogs: o.logs });
  if (t.cancelado) throw new Error('Cancelado');
  if (!t.ok) {
    const m = t.resumen.match(/^ERROR: ([\s\S]+)/m)?.[1].trim() ?? `No se pudo preparar la imagen:\n${t.resumen}`;
    throw new Error(m[0].toUpperCase() + m.slice(1));
  }
}
