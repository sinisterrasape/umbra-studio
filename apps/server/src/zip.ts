// Lectura de archivos ZIP (las entregas de los vídeos y los .docx de Word) sin programas aparte.
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import zlib from 'node:zlib';

interface Entrada { nombre: string; pos: number; comprimido: number; tam: number; metodo: number }
function leerDe(fd: number, pos: number, n: number) { const b = Buffer.alloc(n); return b.subarray(0, fs.readSync(fd, b, 0, n, pos)); }
/** Índice de un ZIP (sin ZIP64: ninguna entrega llega a 4 GB por archivo). */
function indiceZip(fd: number): Entrada[] {
  const tam = fs.fstatSync(fd).size, desde = Math.max(0, tam - 65_557), cola = leerDe(fd, desde, tam - desde), fin = cola.lastIndexOf(Buffer.from('PK\x05\x06'));
  if (fin < 0) throw new Error('El archivo está dañado o no es un ZIP');
  const indice = leerDe(fd, cola.readUInt32LE(fin + 16), cola.readUInt32LE(fin + 12)), r: Entrada[] = [];
  for (let p = 0; p + 46 <= indice.length && indice.readUInt32LE(p) === 0x02014b50;) {
    const largo = indice.readUInt16LE(p + 28);
    r.push({ nombre: indice.toString('utf8', p + 46, p + 46 + largo).replaceAll('\\', '/'), pos: indice.readUInt32LE(p + 42), comprimido: indice.readUInt32LE(p + 20), tam: indice.readUInt32LE(p + 24), metodo: indice.readUInt16LE(p + 10) });
    p += 46 + largo + indice.readUInt16LE(p + 30) + indice.readUInt16LE(p + 32);
  }
  return r;
}
const inicioDatos = (fd: number, e: Entrada) => { const c = leerDe(fd, e.pos, 30); return e.pos + 30 + c.readUInt16LE(26) + c.readUInt16LE(28); };
const conZip = <T,>(ruta: string, f: (fd: number) => T): T => { const fd = fs.openSync(ruta, 'r'); try { return f(fd); } finally { fs.closeSync(fd); } };

/** Textos (.txt y .srt) de un ZIP, y nombres del resto. */
export const leerZip = (ruta: string) => conZip(ruta, (fd) => {
  const textos = new Map<string, string>(), otros: string[] = [];
  for (const e of indiceZip(fd)) {
    if (!/\.(txt|srt)$/i.test(e.nombre) || e.tam > 20_000_000) { otros.push(e.nombre); continue; }
    const datos = leerDe(fd, inicioDatos(fd, e), e.comprimido);
    textos.set(e.nombre, (e.metodo ? zlib.inflateRawSync(datos) : datos).toString('utf8').replace(/^\ufeff/, '').replace(/\r\n/g, '\n'));
  }
  return { textos, otros };
});
/** Saca un archivo del ZIP sin cargarlo en memoria. */
export async function sacarDeZip(ruta: string, nombre: string, destino: string) {
  const { e, desde } = conZip(ruta, (fd) => { const x = indiceZip(fd).find((y) => y.nombre === nombre); if (!x) throw new Error('El archivo ya no está en la entrega'); return { e: x, desde: inicioDatos(fd, x) }; });
  const origen = fs.createReadStream(ruta, { start: desde, end: desde + e.comprimido - 1 });
  await (e.metodo ? pipeline(origen, zlib.createInflateRaw(), fs.createWriteStream(destino)) : pipeline(origen, fs.createWriteStream(destino)));
}
/** Un archivo del ZIP, en memoria. Null si no está. «tope»: lo máximo que puede ocupar ya descomprimido. */
export const leerDeZip = (ruta: string, nombre: string, tope: number): Buffer | null => conZip(ruta, (fd) => {
  const e = indiceZip(fd).find((x) => x.nombre === nombre);
  if (!e) return null;
  if (Math.max(e.tam, e.comprimido) > tope) throw new Error('El archivo es demasiado grande');
  const datos = leerDe(fd, inicioDatos(fd, e), e.comprimido);
  return e.metodo ? zlib.inflateRawSync(datos, { maxOutputLength: tope }) : datos;
});
