// Typst (Apache-2.0), el programa gratuito que maqueta los libros. Umbra lo baja de su GitHub oficial, siempre esta versión,
// comprueba su firma y lo deja en datos/typst. Trabaja solo con la carpeta del producto y no sale a internet después de instalarse.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DATOS_DIR } from '../config.js';
import { ejecutar } from '../util.js';
import { sacarDeZip } from '../zip.js';
import { PLANTILLAS_DIR, propias, rutaPropia } from './catalogo.js';

export const VERSION = '0.15.1';
/** Lo que se baja en cada sistema, con el SHA-256 que publica GitHub. */
const PAQUETES: Record<string, [string, string]> = {
  'win32-x64': ['typst-x86_64-pc-windows-msvc', '19ce3551153c2fe7ee9fa2f95208310c8f4d3209fedb699e0333faf8913f6736'],
  'win32-arm64': ['typst-aarch64-pc-windows-msvc', '4ab28e1b71ec3184d38d580ab797f499b6770d952b6b19167be5cea5c2662e14'],
  'darwin-arm64': ['typst-aarch64-apple-darwin', '48f62ed034aa3a7978309579ac6ca00045e2ef0da73114e8af27cfd8e74dc05a'],
  'darwin-x64': ['typst-x86_64-apple-darwin', '7f9fdd9584866245de9a79e0add8f9236fae6f40a8a45e2c4771ccc14db4e0fa'],
};
const casa = path.join(DATOS_DIR, 'typst'), win = process.platform === 'win32';
export const PAQUETES_DIR = path.join(casa, 'paquetes');
const programa = path.join(casa, VERSION, win ? 'typst.exe' : 'typst');
/** Se escribe al final: si falta, la instalación se quedó a medias. */
const listo = path.join(casa, VERSION, 'listo');

let instalando: { paso: string } | null = null, fallo = '';
export const estado = () => ({ instalado: fs.existsSync(listo), instalando: instalando?.paso ?? null, error: fallo });

export function instalar() {
  if (instalando || fs.existsSync(listo)) return;
  instalando = { paso: 'Descargando Typst' }; fallo = '';
  bajar().catch((e: Error) => { fallo = `No se pudo preparar la página: ${e.message}`; }).finally(() => { instalando = null; });
}
async function bajar() {
  const [nombre, firma] = PAQUETES[`${process.platform}-${process.arch}`] ?? [];
  if (!nombre) throw new Error('Typst no tiene versión para este ordenador');
  const dir = path.dirname(programa), archivo = `${nombre}.${win ? 'zip' : 'tar.xz'}`, llega = path.join(dir, archivo);
  fs.mkdirSync(dir, { recursive: true });
  try {
    const r = await fetch(`https://github.com/typst/typst/releases/download/v${VERSION}/${archivo}`, { signal: AbortSignal.timeout(600_000) }).catch(() => null);
    if (!r?.ok || !r.body) throw new Error('GitHub no contesta. Mira tu conexión y vuelve a intentarlo');
    const suma = crypto.createHash('sha256');
    await pipeline(Readable.fromWeb(r.body as any), async function* (trozos: AsyncIterable<Buffer>) { for await (const t of trozos) { suma.update(t); yield t; } }, fs.createWriteStream(llega));
    if (suma.digest('hex') !== firma) throw new Error('el archivo descargado no es el oficial, así que no se ha usado');
    if (win) await sacarDeZip(llega, `${nombre}/typst.exe`, programa);
    else if ((await ejecutar('tar', ['-xJf', llega, '-C', dir, '--strip-components', '1'], { timeoutMs: 60_000 })).codigo !== 0) throw new Error('no se pudo descomprimir');
  } finally { fs.rmSync(llega, { force: true }); }
  // La primera maquetación baja también la plantilla.
  instalando = { paso: 'Descargando la plantilla' };
  const prueba = path.join(casa, 'prueba');
  try {
    fs.mkdirSync(prueba, { recursive: true });
    ponerPlantillas(prueba);
    fs.writeFileSync(path.join(prueba, 'libro.json'), JSON.stringify({ titulo: 'Prueba', subtitulo: '', diseno: { plantilla: 'moderna', portada: 'lisa', color: '#1d5fa8', imagen: null, tamano: 'a5', autor: '' }, capitulos: [{ id: 'c_1', titulo: 'Uno', bloques: [] }] }));
    await typst(['compile', '--input', 'libro=/libro.json', path.join(prueba, 'moderna.typ'), path.join(prueba, 'prueba.pdf')], prueba);
  } finally { fs.rmSync(prueba, { recursive: true, force: true }); }
  fs.writeFileSync(listo, VERSION);
}

/** Copia las plantillas de Umbra y, si se pide, una de las añadidas. */
export function ponerPlantillas(dir: string, suya: string | null = null) {
  for (const f of fs.readdirSync(PLANTILLAS_DIR)) if (/\.(typ|svg)$/.test(f)) fs.copyFileSync(path.join(PLANTILLAS_DIR, f), path.join(dir, f));
  if (suya && propias().some((p) => p.id === suya)) fs.copyFileSync(rutaPropia(suya, '.typ'), path.join(dir, `${suya}.typ`));
}
/** Typst tal cual, con su código de salida y lo que dice. */
export const lanzarTypst = (args: string[], timeoutMs: number) => ejecutar(programa, args, { timeoutMs });

/** Convierte un SVG de «raiz» en PNG, con las letras de Umbra. */
export async function svgAPng(raiz: string, svg: string, png: string, ancho: number) {
  const suyo = crypto.randomUUID().slice(0, 8), donde = path.join(raiz, `${suyo}.typ`), haciendo = path.join(raiz, `${suyo}.png`);
  fs.writeFileSync(donde, `#set page(width: 400pt, height: auto, margin: 0pt, fill: none)\n#image(${JSON.stringify(`/${svg}`)}, width: 100%)`, 'utf8');
  try { await typst(['compile', '--ppi', String(Math.round(ancho / 400 * 72)), donde, haciendo], raiz); fs.renameSync(haciendo, path.join(raiz, png)); } finally { fs.rmSync(donde, { force: true }); fs.rmSync(haciendo, { force: true }); }
}

/** Lanza Typst sin dejarle leer nada fuera de «raiz». Solo usa las letras de Umbra: el libro sale igual en todos los ordenadores. */
export async function typst([orden, ...args]: string[], raiz: string): Promise<string> {
  const r = await ejecutar(programa, [orden, '--root', raiz, '--font-path', path.join(PLANTILLAS_DIR, 'letras'), '--ignore-system-fonts', '--package-cache-path', PAQUETES_DIR, ...args], { timeoutMs: 120_000 });
  if (r.codigo !== 0) throw new Error(`Typst no pudo maquetar el libro: ${/^error: .*/m.exec(r.error)?.[0].slice(7, 300) ?? 'no contesta'}`);
  return r.salida;
}
