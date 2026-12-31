// Archivos ZIP sin programas aparte: leer (entregas de los vídeos y .docx de Word) y crear (los .epub y las descargas).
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

/** Los nombres de lo que lleva, en su orden. */
export const nombresZip = (ruta: string) => conZip(ruta, (fd) => indiceZip(fd).map((e) => e.nombre));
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

/** Crea un ZIP. «tal»: sin comprimir, para lo que ya lo está y para la primera entrada de un EPUB. Nombres en UTF-8. */
export function crearZip(destino: string, entradas: { nombre: string; datos: Buffer | string | { ruta: string }; tal?: boolean }[]) {
  const fd = fs.openSync(destino, 'w'), indice: Buffer[] = [];
  let pos = 0;
  const escribir = (b: Buffer) => { fs.writeSync(fd, b); pos += b.length; };
  try {
    for (const { nombre, datos, tal } of entradas) {
      const crudo = typeof datos === 'string' ? Buffer.from(datos, 'utf8') : Buffer.isBuffer(datos) ? datos : fs.readFileSync(datos.ruta), dentro = tal ? crudo : zlib.deflateRawSync(crudo), n = Buffer.from(nombre, 'utf8'), desde = pos;
      // Versión, marca de UTF-8, método, fecha fija (1-1-1980), suma y tamaños: iguales en la cabecera y en el índice.
      const comun = Buffer.alloc(26);
      comun.writeUInt16LE(20, 0); comun.writeUInt16LE(0x0800, 2); comun.writeUInt16LE(tal ? 0 : 8, 4); comun.writeUInt16LE(0x21, 8);
      comun.writeUInt32LE(zlib.crc32(crudo), 10); comun.writeUInt32LE(dentro.length, 14); comun.writeUInt32LE(crudo.length, 18); comun.writeUInt16LE(n.length, 22);
      escribir(Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), comun, n])); escribir(dentro);
      const resto = Buffer.alloc(14); resto.writeUInt32LE(desde, 10);
      indice.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), comun, resto, n]));
    }
    const todo = Buffer.concat(indice), fin = Buffer.alloc(22);
    fin.write('PK\x05\x06', 'latin1'); fin.writeUInt16LE(indice.length, 8); fin.writeUInt16LE(indice.length, 10); fin.writeUInt32LE(todo.length, 12); fin.writeUInt32LE(pos, 16);
    escribir(todo); escribir(fin);
  } finally { fs.closeSync(fd); }
}
